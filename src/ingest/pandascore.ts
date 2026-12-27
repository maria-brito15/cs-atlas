import { depths } from "../lib/bracket.ts";
import { teamKey } from "../lib/text.ts";
import { sql } from "../lib/db.ts";
import { httpsUrl } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { identityIndex } from "./store.ts";
import { syncPhotos, type PsPlayer } from "./photos.ts";
import { catalog } from "./catalog.ts";
import type { Provider, Stats } from "./provider.ts";

export interface PsMatch {
  id: number; status: string; begin_at: string | null; scheduled_at: string | null; winner_id: number | null;
  opponents: { opponent: { id: number; name: string; image_url?: string | null } }[];
  results: { team_id: number; score: number }[];
  league?: { name: string } | null; serie?: { full_name: string } | null;
  name?: string; number_of_games?: number; tournament?: PsStage | null;
  games?: { position: number; finished?: boolean; forfeit?: boolean; winner?: { id: number | null } | null }[];
  streams_list?: { raw_url: string; main: boolean; language?: string; official?: boolean }[];
}
export interface PsStage {
  id: number; serie_id: number; name: string; tier?: string | null; prizepool?: string | null; type?: string | null;
  has_bracket?: boolean; begin_at?: string | null; end_at?: string | null;
}
export interface PsBracketMatch {
  id: number; name: string; begin_at?: string | null; scheduled_at?: string | null; status?: string; winner_id?: number | null;
  opponents?: { opponent: { id: number; name: string } }[]; results?: { team_id: number; score: number }[]; previous_matches?: { type: string; match_id: number }[] }
export interface PsStanding { rank: number; wins?: number; losses?: number; team?: { id: number; name: string } }

export async function saveStage(t: PsStage, league: string, serie: string | null) {
  const row = { ps_id: t.id, serie_id: t.serie_id, league, serie, name: t.name, tier: t.tier ?? null, prizepool: t.prizepool ?? null,
    mode: t.type ?? null, has_bracket: t.has_bracket ?? null, starts_at: t.begin_at ?? null, ends_at: t.end_at ?? null };
  await sql`INSERT INTO stage ${sql(row)} ON CONFLICT (ps_id) DO UPDATE SET ${sql(row)}`;
}

/** Replaces a stage's bracket paths and table with what the source publishes now. */
export async function saveStageDetail(stageId: number, bracket: PsBracketMatch[], table: PsStanding[]) {
  const links = bracket.flatMap((m) => (m.previous_matches ?? []).filter((p) => p.type === "winner" || p.type === "loser")
    .map((p) => ({ stage_id: stageId, from_ps: p.match_id, to_ps: m.id, kind: p.type, to_label: m.name, to_at: m.begin_at ?? m.scheduled_at ?? null })));
  const rounds = depths(bracket.map((m) => ({ id: m.id, label: m.name, previous: m.previous_matches ?? [] })));
  const nodes = bracket.map((m) => {
    const [a, b] = [m.opponents?.[0]?.opponent, m.opponents?.[1]?.opponent];
    const score = (id?: number) => (m.status === "not_started" || id === undefined ? null : m.results?.find((r) => r.team_id === id)?.score ?? null);
    return { stage_id: stageId, ps_id: m.id, label: m.name, starts_at: m.begin_at ?? m.scheduled_at ?? null, status: m.status ?? null,
      a_name: a?.name ?? null, b_name: b?.name ?? null, a_score: score(a?.id), b_score: score(b?.id),
      winner_side: a && m.winner_id === a.id ? "a" : b && m.winner_id === b.id ? "b" : null, depth: rounds.get(m.id) ?? 0 };
  });
  const ids = await identityIndex();
  const rows: { stage_id: number; team_id: number; rank: number; wins: number | null; losses: number | null }[] = [];
  for (const s of table) if (s.team && Number.isInteger(s.rank))
    rows.push({ stage_id: stageId, team_id: await ids.team(s.team.name, "pandascore"), rank: s.rank, wins: s.wins ?? null, losses: s.losses ?? null });
  await sql.begin(async (tx) => {
    await tx`DELETE FROM bracket_link WHERE stage_id = ${stageId}`;
    await tx`DELETE FROM bracket_match WHERE stage_id = ${stageId}`;
    for (const n of nodes) await tx`INSERT INTO bracket_match ${tx(n)} ON CONFLICT DO NOTHING`;
    await tx`DELETE FROM standing WHERE stage_id = ${stageId}`;
    for (const l of links) await tx`INSERT INTO bracket_link ${tx(l)} ON CONFLICT DO NOTHING`;
    for (const r of rows) await tx`INSERT INTO standing ${tx(r)} ON CONFLICT DO NOTHING`;
  });
}

const logoUrl = (u?: string | null) => (u?.startsWith("https://cdn-api.pandascore.co/") ? u : null);

export interface PsTeam { name: string; image_url?: string | null }

/** Fills logos of teams we already have. Two PandaScore teams with the same name leave that name without a logo. */
export async function saveLogos(list: PsTeam[]): Promise<number> {
  const byKey = Map.groupBy(list.filter((t) => logoUrl(t.image_url)), (t) => teamKey(t.name));
  let n = 0;
  for (const [key, found] of byKey) {
    if (found.length !== 1) continue;
    n += (await sql`UPDATE team SET logo_url = ${found[0].image_url!} WHERE name_key = ${key} AND logo_url IS NULL`).count;
  }
  return n;
}

async function syncLogos(get: (page: number) => Promise<PsTeam[]>) {
  const [done] = await sql`SELECT 1 FROM import_checkpoint WHERE source = 'pandascore' AND unit = 'logos' AND done_at > now() - interval '7 days'`;
  if (done) return 0;
  const all: PsTeam[] = [];
  for (let page = 1; page <= 200; page++) {
    const list = await get(page);
    all.push(...list);
    if (list.length < 100) break;
  }
  const n = await saveLogos(all);
  await sql`INSERT INTO import_checkpoint (source, unit) VALUES ('pandascore', 'logos') ON CONFLICT (source, unit) DO UPDATE SET done_at = now()`;
  return n;
}

const STATUS: Record<string, string> = { not_started: "scheduled", running: "running", finished: "finished", canceled: "canceled", postponed: "scheduled" };

export async function savePandaMatches(list: PsMatch[]): Promise<number> {
  const ids = await identityIndex();
  let saved = 0;
  for (const m of list) {
    const [a, b] = (m.opponents ?? []).map((o) => o.opponent);
    const at = m.begin_at ?? m.scheduled_at;
    const status = STATUS[m.status];
    if (!at || !status || (status === "finished" && !(a && b))) continue; // nothing truthful to store
    const ta = a ? await ids.team(a.name, "pandascore") : null, tb = b ? await ids.team(b.name, "pandascore") : null;
    if (ta !== null && ta === tb) continue;
    for (const [team, o] of [[ta, a], [tb, b]] as const) if (team !== null && logoUrl(o?.image_url)) await sql`UPDATE team SET logo_url = ${logoUrl(o!.image_url)} WHERE id = ${team}`;
    const score = (id?: number) => (status === "scheduled" || id === undefined ? null : m.results?.find((r) => r.team_id === id)?.score ?? null);
    if (m.tournament && m.league) await saveStage(m.tournament, m.league.name, m.serie?.full_name ?? null);
    // main first, then Portuguese, then English
    const order = (x: { main: boolean; language: string | null }) => (x.main ? 0 : x.language === "pt" ? 1 : x.language === "en" ? 2 : 3);
    const streams = (m.streams_list ?? []).flatMap((x) => { const url = httpsUrl(x.raw_url); return url ? [{ url, language: x.language ?? null, official: !!x.official, main: !!x.main }] : []; })
      .sort((x, y) => order(x) - order(y)).slice(0, 8);
    const maps = (m.games ?? []).filter((g) => g.finished && g.winner?.id != null && (g.winner.id === a?.id || g.winner.id === b?.id))
      .sort((x, y) => x.position - y.position).map((g) => ({ n: g.position, winner: g.winner!.id === a!.id ? ta : tb, forfeit: !!g.forfeit }));
    const row = {
      games: sql.json(maps),
      streams: sql.json(streams),
      stage_id: m.tournament?.id ?? null, label: m.name ?? null, best_of: m.number_of_games ?? null,
      dedup_key: `pandascore:${m.id}`, played_on: at.slice(0, 10), starts_at: at, status, team_a: ta, team_b: tb,
      winner: a && m.winner_id === a.id ? ta : b && m.winner_id === b.id ? tb : null, score_a: score(a?.id), score_b: score(b?.id),
      event_name: [m.league?.name, m.serie?.full_name].filter(Boolean).join(" ") || null,
      stream_url: httpsUrl((m.streams_list?.find((s) => s.main) ?? m.streams_list?.[0])?.raw_url), origin: "pandascore", verified_at: new Date(),
    };
    await sql`INSERT INTO match ${sql(row as any)} ON CONFLICT (dedup_key) DO UPDATE SET ${sql(row as any)}`;
    saved++;
  }
  return saved;
}

const DAY = 86_400_000;

/** Pages through upcoming matches, soonest first, until one starts beyond the window or the list ends. */
export async function fetchUpcoming(get: (page: number) => Promise<PsMatch[]>, now = Date.now(), days = 31, maxPages = 30): Promise<PsMatch[]> {
  const until = now + days * DAY;
  const out: PsMatch[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const list = await get(page);
    const starts = list.map((m) => Date.parse(m.begin_at ?? m.scheduled_at ?? ""));
    out.push(...list.filter((_, i) => !(starts[i] > until)));
    if (list.length < 100 || starts.some((t) => t > until)) return out;
  }
  throw new Error(`PandaScore schedule exceeds ${maxPages} pages; the month would be incomplete`);
}

export const pandascore: Provider = {
  ...catalog.pandascore,
  async sync() {
    const api = <T>(path: string) => getJson<T>(`https://api.pandascore.co${path}`,
      { headers: { Authorization: `Bearer ${process.env.PANDASCORE_TOKEN}` }, gapMs: 4000 });
    const get = (path: string) => api<PsMatch[]>(`/csgo/matches/${path}`);
    const ahead = await fetchUpcoming((page) => get(`upcoming?sort=begin_at&per_page=100&page=${page}`));
    const running = await get("running?per_page=100");
    const stats: Stats = {
      upcoming: await savePandaMatches(ahead),
      running: await savePandaMatches(running),
      past: await savePandaMatches(await get("past?per_page=100")),
    };

    // bracket, table and sibling stages for every tournament with something still to play
    const live = [...ahead, ...running].filter((m) => m.tournament && m.league);
    const optional = async <T>(path: string): Promise<T[]> => {
      try { return await api<T[]>(path); } catch (e) { if (e instanceof Error && /HTTP 40[34]/.test(e.message)) return []; throw e; }
    };
    for (const [id] of Map.groupBy(live, (m) => m.tournament!.id))
      await saveStageDetail(id, await optional<PsBracketMatch>(`/tournaments/${id}/brackets`), await optional<PsStanding>(`/tournaments/${id}/standings`));
    for (const [serieId, list] of Map.groupBy(live, (m) => m.tournament!.serie_id))
      for (const t of await optional<PsStage>(`/csgo/tournaments?filter[serie_id]=${serieId}&per_page=100`))
        await saveStage(t, list[0].league!.name, list[0].serie?.full_name ?? null);
    stats.logos = await syncLogos((page) => api<PsTeam[]>(`/csgo/teams?per_page=100&page=${page}`));
    stats.photos = await syncPhotos((page) => api<PsPlayer[]>(`/csgo/players?per_page=100&page=${page}`));
    stats.stages = (await sql`SELECT count(*)::int n FROM stage`)[0].n;
    return stats;
  },
};
