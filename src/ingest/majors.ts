/** Map and round scores from Wikipedia's Major articles (CC BY-SA 4.0), through the MediaWiki API. */
import { sql } from "../lib/db.ts";
import { teamKey } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { catalog } from "./catalog.ts";
import type { Provider, Stats } from "./provider.ts";

const PAGES = ["PGL Major Copenhagen 2024", "Perfect World Shanghai Major 2024", "Blast Austin Major 2025", "StarLadder Budapest Major 2025", "IEM Cologne Major 2026", "PGL Major Singapore 2026"];

export interface MapScore { map: string | null; a: number; b: number }
export interface Series { a: string; b: string; date: string | null; maps: MapScore[] }

/** "[[Team Spirit (esports)|Spirit]] " -> "Spirit" */
const plain = (v: string) => v.replace(/<!--[\s\S]*?-->|<ref[\s\S]*?(<\/ref>|\/>)/g, "").replace(/\{\{[^{}]*\}\}/g, "")
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").trim();
/** `|key = value` pairs; links are resolved first so their pipes do not split values. */
const fields = (block: string) => new Map([...block.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").matchAll(/\|\s*([\w-]+)\s*=\s*([^|\n}]*)/g)].map((m) => [m[1].toLowerCase(), plain(m[2])]));
const rounds = (v: string | undefined) => (v && /^\d{1,2}$/.test(v) ? Number(v) : null);
const decided = (a: number | null, b: number | null): a is number => a !== null && b !== null && a !== b && Math.max(a, b) >= 13;

/** The infobox writes "start_date=March 17" and "end_date=31, 2024" (or "December 15, 2024"): year and month are shared. */
export function articleDates(text: string): { from: string | null; to: string | null } {
  const field = (key: string) => plain(new RegExp(`\\|\\s*${key}\\s*=([^\\n|]*)`).exec(text)?.[1] ?? "");
  const start = field("start_date"), end = field("end_date");
  const year = /\b20\d\d\b/.exec(end)?.[0], month = /[A-Za-z]+/.exec(start)?.[0];
  const iso = (v: string) => { const t = Date.parse(v + " UTC"); return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10); };
  if (!start || !year) return { from: null, to: null };
  return { from: iso(`${start.replace(/,?\s*20\d\d/, "")} ${year}`), to: iso(/^\d/.test(end) ? `${month} ${end}` : end) };
}

export function parseArticle(text: string): { from: string | null; to: string | null; series: Series[] } {
  const { from, to } = articleDates(text);
  const series: Series[] = [];
  for (const part of text.split(/\{\{\s*Esports match/i).slice(1)) {
    const f = fields(part.split(/\n\{\{|\n==/)[0]);
    const maps: MapScore[] = [];
    for (let i = 1; i <= 5; i++) {
      const a = rounds(f.get(`map${i}team1score`)), b = rounds(f.get(`map${i}team2score`));
      if (decided(a, b)) maps.push({ map: f.get(`map${i}`) || null, a, b: b! });
    }
    const t = Date.parse(`${f.get("date")} ${f.get("year")} UTC`);
    if (f.get("team1") && f.get("team2") && maps.length) series.push({ a: f.get("team1")!, b: f.get("team2")!, date: Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10), maps });
  }
  for (const part of text.split(/\{\{\s*8TeamBracket/i).slice(1)) {
    const f = fields(part.split(/\n==/)[0]);
    for (const [round, pairs] of [[1, 4], [2, 2], [3, 1]]) for (let p = 0; p < pairs; p++) {
      const [x, y] = [p * 2 + 1, p * 2 + 2];
      const maps: MapScore[] = [];
      for (let i = 1; i <= 5; i++) {
        const a = rounds(f.get(`rd${round}-score${x}-${i}`)), b = rounds(f.get(`rd${round}-score${y}-${i}`));
        if (decided(a, b)) maps.push({ map: null, a, b: b! });
      }
      const a = f.get(`rd${round}-team${x}`), b = f.get(`rd${round}-team${y}`);
      if (a && b && maps.length) series.push({ a, b, date: null, maps });
    }
  }
  return { from, to, series };
}

/** Attaches each series to one recorded match of the same pairing, only if the winner agrees. */
export async function attach(article: ReturnType<typeof parseArticle>, url: string): Promise<number> {
  const dates = article.series.flatMap((s) => (s.date ? [s.date] : [])).sort();
  const from = article.from ?? dates[0], to = article.to ?? (dates[0] && new Date(Date.parse(dates.at(-1)!) + 21 * 86_400_000).toISOString().slice(0, 10));
  if (!from || !to) return 0;
  let n = 0;
  const used: number[] = [];
  // dated series first; playoff series have no date and take the latest remaining meeting
  for (const s of [...article.series].sort((x, y) => Number(!x.date) - Number(!y.date))) {
    const found = await sql`SELECT m.id, a.name_key = ${teamKey(s.a)} same, m.winner = m.team_a a_won
      FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b
      WHERE m.winner IS NOT NULL AND m.played_on BETWEEN ${from}::date - 1 AND ${to}::date + 1 AND NOT m.id = ANY(${used})
        AND ((a.name_key = ${teamKey(s.a)} AND b.name_key = ${teamKey(s.b)}) OR (a.name_key = ${teamKey(s.b)} AND b.name_key = ${teamKey(s.a)}))
        ${s.date ? sql`AND m.played_on BETWEEN ${s.date}::date - 1 AND ${s.date}::date + 1` : sql``}
      ORDER BY ${s.date ? sql`abs(m.played_on - ${s.date}::date)` : sql`m.played_on DESC`}, m.id DESC`;
    const wonByA = s.maps.filter((m) => m.a > m.b).length * 2 > s.maps.length;
    const match = found.find((m) => (m.same ? m.a_won : !m.a_won) === wonByA);
    if (!match) continue;
    used.push(match.id);
    const maps = match.same ? s.maps : s.maps.map((m) => ({ map: m.map, a: m.b, b: m.a }));
    await sql`UPDATE match SET map_scores = ${sql.json(maps as never)}, map_source = ${url} WHERE id = ${match.id}`;
    n++;
  }
  return n;
}

export const majors: Provider = {
  ...catalog.majors,
  async sync() {
    const stats: Stats = { articles: 0, series: 0, attached: 0 };
    for (const title of PAGES) {
      const params = new URLSearchParams({ action: "parse", format: "json", formatversion: "2", redirects: "1", prop: "wikitext", page: title });
      const r = await getJson<{ parse?: { title: string; wikitext: string } }>(`https://en.wikipedia.org/w/api.php?${params}`, { gapMs: 1500 });
      if (!r.parse) continue;
      const article = parseArticle(r.parse.wikitext);
      stats.articles++;
      stats.series += article.series.length;
      stats.attached += await attach(article, `https://en.wikipedia.org/wiki/${encodeURIComponent(r.parse.title.replaceAll(" ", "_"))}`);
    }
    return stats;
  },
};
