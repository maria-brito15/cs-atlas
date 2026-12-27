/** Champions and the current map pool, read from Wikipedia (CC BY-SA 4.0). */
import { sql } from "../lib/db.ts";
import { getJson } from "./http.ts";
import { chunks } from "./store.ts";
import { catalog } from "./catalog.ts";
import type { Provider } from "./provider.ts";

export interface Champion { series: string; game: string; year: number; event: string; winner: string; runner_up: string | null; result: string | null; article?: string; winner_page?: string }

const clean = (v: string) => v.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "")
  .replace(/\{\{align\|\w+\|([^{}]*)\}\}/gi, "$1").replace(/\{\{[^{}]*\}\}/g, "")
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").trim();
/** Drops a leading `style="…" |` from a table cell. */
const cell = (line: string) => clean(line.replace(/^[|!]\s*/, "").replace(/^(?:[\w-]+="[^"]*"\s*)+\|/, ""));

const target = (line: string) => /\[\[([^\]|#]+)/.exec(line)?.[1].trim();

/** The infobox "mvp = …" value: the person's name and, if linked, their article. */
export function parseMvp(text: string): { name: string; page?: string } | null {
  const raw = /\|\s*mvp\s*=([^\n]*)/i.exec(text)?.[1].replace(/\{\{Proper name\|([^{}]*)\}\}/gi, "$1");
  const name = raw && clean(raw.replace(/<ref[\s\S]*$/, "")).replace(/^\[\[|\]\]$/g, "");
  return name ? { name, page: target(raw!.replace(/<ref[\s\S]*$/, "")) } : null;
}

/** Nickname of one roster entry: the quoted handle of a full name, or the bare handle. */
const handle = (entry: string) => {
  const text = clean(entry.replace(/\{\{(?:Proper name|flagicon[^|}]*)\|([^{}]*)\}\}/gi, "$1")).replace(/^\[\[|\]\]$/g, "").trim();
  return /"([^"]+)"/.exec(text)?.[1] ?? text;
};

/** The players of the winning team, from the champion's row of the final standings or, failing that, the team roster tables. */
export function parseRoster(text: string, winner: string): string[] {
  const body = text.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|\{\{efn[^{}]*(\{\{[^{}]*\}\}[^{}]*)*\}\}/gi, "");
  const standings = body.slice(Math.max(body.search(/==\s*Final [Ss]tandings/), 0));
  const row = standings.slice(standings.search(/gold/i)).split(/\n\|-|\n\|\}/)[0];
  for (const line of row.split("\n")) {
    const cell = line.replace(/^\|\s*(style="[^"]*"\s*\|)?/, "");
    // the comma list is the roster; templates are unwrapped first so their pipes do not split it
    const names = cell.replace(/\{\{Proper name\|([^{}]*)\}\}/gi, "$1").split(/,(?!\d)/).map(handle).filter(Boolean);
    if (names.length >= 4 && names.length <= 6) return names;
  }
  const short = winner.replace(/^Team /, "").toLowerCase();
  for (const block of body.split(/\n\|-/)) {
    const lines = block.split("\n");
    const head = lines.findIndex((l) => /^\|\s*(\[\[[^\]]*\|)?\s*'''/.test(l) && clean(l.slice(1)).toLowerCase().includes(short));
    if (head < 0) continue;
    const names = lines.slice(head).filter((l) => l.startsWith("*") && !/strikethrough|<s>/i.test(l)).map((l) => handle(l.slice(1)));
    // a player brought in mid-event is listed in another cell, marked as a replacement
    const late = lines.filter((l) => !l.startsWith("*") && /\(replaced /i.test(l)).map((l) => handle(l.slice(1).split("<br")[0]));
    if (names.length >= 3) return [...names, ...late];
  }
  return [];
}

export function parseMajors(text: string): Champion[] {
  const out: Champion[] = [];
  let game = "CS:GO";
  for (const row of text.split(/\n\|-/)) {
    if (/In ''Counter-Strike 2''/.test(row)) game = "CS2";
    const lines = row.split("\n").filter((l) => /^[|!]/.test(l));
    const at = lines.findIndex((l) => l.includes("{{dts|"));
    if (at < 1) continue;
    const head = lines.find((l) => l.startsWith("!"));
    const year = /\b(20\d\d)\b(?!.*\b20\d\d\b)/.exec(clean(lines[at].replace(/\{\{dts\|([^}]*)\}\}/g, "$1")))?.[1];
    const [winner, result, runner] = [1, 2, 3].map((i) => cell(lines[at + i] ?? ""));
    if (!head || !year || !winner || /^(tbd|tba)/i.test(winner) || !/\d/.test(result)) continue;
    out.push({ series: "Major", game, year: Number(year), event: cell(head.replace(/^!\s*scope="row"\s*\|/, "!")), winner, runner_up: runner || null, result,
      article: head.includes("[[") ? target(head) : undefined, winner_page: target(lines[at + 1]) });
  }
  return out;
}

export function parseEswc(text: string): Champion[] {
  const out: Champion[] = [];
  let year = 0, open: string | null = null;
  for (const line of text.split("\n")) {
    const heading = /^===\s*(\d{4})/.exec(line);
    if (heading) { year = Number(heading[1]); open = null; continue; }
    const label = /'{3,5}\s*(?:\[\[)?(Counter-Strike(?:: Source|: Global Offensive)?)(?:\]\])?\s*'{3,5}(?!\s*(?:Female|Girls))/.exec(line);
    if (label && year) open = label[1];
    else if (/^\|-/.test(line)) open = null;
    if (!open) continue;
    // links first, so their pipes and brackets do not cut the name; rosters in parentheses are dropped
    const flat = line.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
    const winner = clean(/\{\{flag(?:icon)?\|[^}]*\}\}\s*([^|\n<{(]+)/.exec(flat)?.[1] ?? "").replace(/\*$/, "").trim();
    if (!winner) continue;
    const game = open.endsWith("Source") ? "Source" : open.endsWith("Offensive") ? "CS:GO" : "CS 1.6";
    out.push({ series: "ESWC", game, year, event: `Esports World Cup ${year}`, winner, runner_up: null, result: null });
    open = null;
  }
  return out;
}

/** "As of July 2026, the seven Active Duty maps … are A, B and C." */
export function parseActiveDuty(text: string): string | null {
  const m = /As of ([A-Z]\w+ \d{4}), the \w+ Active Duty maps[^.]*? are ([^.]+)\./.exec(clean(text));
  return m ? `${m[1]}|${m[2].split(/,| and /).map((s) => s.trim()).filter(Boolean).join(",")}` : null;
}

async function page(title: string): Promise<{ text: string; url: string } | null> {
  const params = new URLSearchParams({ action: "parse", format: "json", formatversion: "2", redirects: "1", prop: "wikitext", page: title });
  const r = await getJson<{ parse?: { title: string; wikitext: string } }>(`https://en.wikipedia.org/w/api.php?${params}`, { gapMs: 8000 });
  return r.parse ? { text: r.parse.wikitext, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.parse.title.replaceAll(" ", "_"))}` } : null;
}

const wiki = async <T>(params: Record<string, string>) =>
  getJson<T>(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", action: "query", redirects: "1", ...params })}`, { gapMs: 8000 });
interface Query { normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[]; pages: { title: string; pageprops?: { wikibase_item?: string }; revisions?: { slots: { main: { content: string } } }[] }[] }

/** Results keyed by the title that was asked for, following normalisation and redirects. */
async function lookup(titles: string[], params: Record<string, string>) {
  const out = new Map<string, Query["pages"][number]>();
  for (const batch of chunks([...new Set(titles)], 40)) {
    const { query } = await wiki<{ query: Query }>({ ...params, titles: batch.join("|") });
    for (const asked of batch) {
      let title = asked;
      for (const step of [query.normalized, query.redirects]) title = step?.find((x) => x.from === title)?.to ?? title;
      const found = query.pages.find((p) => p.title === title);
      if (found) out.set(asked, found);
    }
  }
  return out;
}

const shortName = (country: string) => country.replace(/^Kingdom of (the )?/, "");

/** Nationality of a Counter-Strike player known to Wikidata only by nickname; ambiguous nicknames get nothing. */
async function countriesByNick(nicks: string[]): Promise<Map<string, string>> {
  if (!nicks.length) return new Map();
  const q = `SELECT ?n ?p ?cLabel WHERE { VALUES ?n { ${nicks.map((n) => JSON.stringify(n)).join(" ")} } ?p wdt:P742 ?n; wdt:P31 wd:Q5; wdt:P27 ?c.
    FILTER EXISTS { { ?p wdt:P641 ?g. VALUES ?g { wd:Q15717790 wd:Q163628 wd:Q842146 wd:Q111165107 } } UNION { ?p wdt:P8878 ?hltv } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
  const r = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), { gapMs: 5000 });
  const byNick = Map.groupBy(r.results.bindings, (b) => b.n.value);
  return new Map([...byNick].filter(([, l]) => new Set(l.map((b) => b.p.value)).size === 1).map(([n, l]) => [n, shortName(l[0].cLabel.value)]));
}

/** Home country of an organisation (country, origin or headquarters) or nationality of a person. */
async function countriesOf(items: string[]): Promise<Map<string, string>> {
  const q = `SELECT ?i ?cLabel WHERE { VALUES ?i { ${items.map((i) => "wd:" + i).join(" ")} }
    OPTIONAL { ?i wdt:P27 ?a } OPTIONAL { ?i wdt:P17 ?b } OPTIONAL { ?i wdt:P495 ?o } OPTIONAL { ?i wdt:P159/wdt:P17 ?h }
    BIND(COALESCE(?a, ?b, ?o, ?h) AS ?c) FILTER(BOUND(?c)) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
  const r = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), { gapMs: 5000 });
  return new Map(r.results.bindings.map((b) => [b.i.value.split("/").pop()!, shortName(b.cLabel.value)]));
}

/** Fills MVPs and flags for the Majors already stored. */
export async function syncMvps() {
  const majors = await sql`SELECT ord, winner, article, winner_page FROM champion WHERE series = 'Major'`;
  const articles = await lookup(majors.flatMap((m) => (m.article ? [m.article] : [])), { prop: "revisions", rvprop: "content", rvslots: "main" });
  const mvps = new Map(majors.map((m) => [m.ord as number, parseMvp(articles.get(m.article)?.revisions?.[0].slots.main.content ?? "")]));
  const pages = [...majors.flatMap((m) => (m.winner_page ? [m.winner_page as string] : [])), ...[...mvps.values()].flatMap((v) => (v?.page ? [v.page] : []))];
  const ids = await lookup(pages, { prop: "pageprops", ppprop: "wikibase_item" });
  const item = (title?: string) => (title ? ids.get(title)?.pageprops?.wikibase_item : undefined);
  const countries = await countriesOf([...new Set(pages.flatMap((p) => item(p) ?? []))]);
  const nickOf = (name?: string) => (name ? /"([^"]+)"/.exec(name)?.[1] : undefined);
  const byNick = await countriesByNick([...new Set([...mvps.values()].filter((v) => v && !countries.get(item(v.page) ?? "")).flatMap((v) => nickOf(v!.name) ?? []))]);
  for (const m of majors) {
    const mvp = mvps.get(m.ord);
    const roster = parseRoster(articles.get(m.article)?.revisions?.[0].slots.main.content ?? "", m.winner);
    // without an article, a nickname in quotes may still match a player whose country we already verified
    const nick = nickOf(mvp?.name);
    const [known] = nick ? await sql`SELECT country FROM player WHERE nickname = ${nick} AND country IS NOT NULL LIMIT 1` : [];
    await sql`UPDATE champion SET roster = ${sql.json(roster)}, mvp = ${mvp?.name ?? null}, mvp_country = ${countries.get(item(mvp?.page) ?? "") ?? byNick.get(nick ?? "") ?? known?.country ?? null},
      winner_country = ${countries.get(item(m.winner_page) ?? "") ?? null} WHERE series = 'Major' AND ord = ${m.ord}`;
  }
  return mvps.size;
}

export const history: Provider = {
  ...catalog.history,
  async sync() {
    const stats: Record<string, number> = {};
    for (const [series, title, parse] of [["Major", "Counter-Strike Major Championships", parseMajors], ["ESWC", "Esports World Convention", parseEswc]] as const) {
      const p = await page(title);
      const rows = p ? parse(p.text).map((c, ord) => ({ ...c, article: c.article ?? null, winner_page: c.winner_page ?? null, ord, source_url: p.url })) : [];
      if (!rows.length) throw new Error(`no champion read from "${title}"; the article layout may have changed`);
      await sql.begin(async (tx) => {
        await tx`DELETE FROM champion WHERE series = ${series}`;
        await tx`INSERT INTO champion ${tx(rows)}`;
      });
      stats[series] = rows.length;
    }
    stats.mvps = await syncMvps();
    const maps = await page("List of competitive Counter-Strike maps");
    const value = maps && parseActiveDuty(maps.text);
    if (value) await sql`INSERT INTO fact (key, value, source_url) VALUES ('active-duty', ${value}, ${maps.url})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, source_url = EXCLUDED.source_url, fetched_at = now()`;
    stats.maps = value ? 1 : 0;
    return stats;
  },
};
