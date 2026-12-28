import { sql } from "./db.ts";
import { like } from "./params.ts";
import { estimate, type Side } from "./model.ts";
import { today } from "./dates.ts";

export const PAGE = 50;
export interface MatchRow {
  id: number; played_on: string; starts_at: Date | null; status: string; lan: boolean | null; event_name: string | null;
  score_a: number | null; score_b: number | null; games?: any; map_scores?: { map: string | null; a: number; b: number }[] | null; map_source?: string | null; stage_id?: number | null; winner: number | null; origin: string; source_url: string | null; stream_url: string | null; verified_at: Date;
  team_a: number | null; team_b: number | null; a_name: string | null; a_slug: string | null; b_name: string | null; b_slug: string | null;
}
const MATCH = sql`SELECT m.*, a.name a_name, a.slug a_slug, b.name b_name, b.slug b_slug
  FROM match m LEFT JOIN team a ON a.id = m.team_a LEFT JOIN team b ON b.id = m.team_b`;

export interface MatchFilter { team?: number; opponent?: number; player?: number; from?: string | null; to?: string | null; status?: string[]; lan?: boolean; event?: string; page?: number; limit?: number }

export async function matches(f: MatchFilter = {}): Promise<MatchRow[]> {
  const status = f.status ?? ["finished"];
  const limit = f.limit ?? PAGE;
  const order = status.includes("finished") ? sql`m.played_on DESC, m.id DESC` : sql`m.starts_at, m.id`;
  return sql<MatchRow[]>`${MATCH} WHERE m.status = ANY(${status})
    ${f.team ? sql`AND ${f.team} IN (m.team_a, m.team_b)` : sql``}
    ${f.opponent ? sql`AND ${f.opponent} IN (m.team_a, m.team_b)` : sql``}
    ${f.player ? sql`AND m.id IN (SELECT match_id FROM match_player WHERE player_id = ${f.player})` : sql``}
    ${f.from ? sql`AND m.played_on >= ${f.from}` : sql``}
    ${f.to ? sql`AND m.played_on <= ${f.to}` : sql``}
    ${f.lan ? sql`AND m.lan` : sql``}
    ${f.event ? sql`AND m.event_name ILIKE ${like(f.event)}` : sql``}
    ORDER BY ${order} LIMIT ${limit} OFFSET ${((f.page ?? 1) - 1) * limit}`;
}

export async function match(id: number) {
  const [m] = await sql<MatchRow[]>`${MATCH} WHERE m.id = ${id}`;
  if (!m) return null;
  const lineup = await sql`SELECT p.slug, p.nickname, p.photo_url, mp.team_id FROM match_player mp JOIN player p ON p.id = mp.player_id WHERE mp.match_id = ${id} ORDER BY p.nick_key`;
  return { ...m, lineup };
}

export async function teamBySlug(slug: string) {
  return (await sql`SELECT * FROM team WHERE slug = ${slug.replaceAll("\0", "")}`)[0] ?? null;
}
export async function playerBySlug(slug: string) {
  return (await sql`SELECT * FROM player WHERE slug = ${slug.replaceAll("\0", "")}`)[0] ?? null;
}

export const teams = (q: string, pg: number, f: { country?: string; ranked?: boolean; sort?: string } = {}) => sql`
  WITH latest AS (SELECT max(as_of) d FROM ranking_entry WHERE region = 'global'),
  prev AS (SELECT max(as_of) d FROM ranking_entry, latest WHERE region = 'global' AND as_of < latest.d),
  page AS (
    SELECT t.id, t.slug, t.name, t.country, r.position, r.points, r.roster, c.played, c.won,
      row_number() OVER (ORDER BY ${f.sort === "name" ? sql`t.name` : f.sort === "played" ? sql`c.played DESC, t.name` : sql`r.position NULLS LAST, t.name`}, t.id) n
    FROM team t LEFT JOIN ranking_entry r ON r.team_id = t.id AND r.source = 'vrs' AND r.region = 'global' AND r.as_of = (SELECT d FROM latest)
      CROSS JOIN LATERAL (SELECT count(*)::int played, count(*) FILTER (WHERE m.winner = t.id)::int won FROM match m
        WHERE t.id IN (m.team_a, m.team_b) AND m.status = 'finished') c
    WHERE true ${q ? sql`AND t.name ILIKE ${like(q)}` : sql``} ${f.country ? sql`AND t.country = ${f.country}` : sql``} ${f.ranked ? sql`AND r.position IS NOT NULL` : sql``}
    ORDER BY n LIMIT ${PAGE} OFFSET ${(pg - 1) * PAGE})
  SELECT page.*, (SELECT min(p.position) FROM ranking_entry p WHERE p.team_id = page.id AND p.region = 'global' AND p.as_of = (SELECT d FROM prev)) previous
  FROM page ORDER BY n`;

export const players = (q: string, pg: number, f: { country?: string; team?: number; since?: string | null; sort?: string } = {}) => sql`
  WITH page AS (
    SELECT p.id, p.slug, p.nickname, p.real_name, p.country, p.uncertain, p.last_seen, p.photo_url, t.name team, t.slug team_slug,
      row_number() OVER (ORDER BY ${f.sort === "name" ? sql`p.nick_key` : f.sort === "recent" ? sql`p.last_seen DESC NULLS LAST, p.nick_key` : sql`r.position NULLS LAST, p.last_seen DESC NULLS LAST, p.nick_key`}, p.id) n
    FROM player p LEFT JOIN team t ON t.id = p.last_team
      LEFT JOIN (SELECT team_id, min(position) position FROM ranking_entry WHERE region = 'global'
        AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global') GROUP BY team_id) r ON r.team_id = p.last_team
    WHERE true ${q ? sql`AND (p.nickname ILIKE ${like(q)} OR p.real_name ILIKE ${like(q)})` : sql``} ${f.country ? sql`AND p.country = ${f.country}` : sql``}
      ${f.team ? sql`AND p.last_team = ${f.team}` : sql``} ${f.since ? sql`AND p.last_seen >= ${f.since}` : sql``}
    ORDER BY n LIMIT ${PAGE} OFFSET ${(pg - 1) * PAGE})
  SELECT page.*, c.played, c.won FROM page CROSS JOIN LATERAL (
    SELECT count(*)::int played, count(*) FILTER (WHERE m.winner = mp.team_id)::int won FROM match_player mp JOIN match m ON m.id = mp.match_id
    WHERE mp.player_id = page.id AND m.status = 'finished') c
  ORDER BY n`;

export async function record(f: { team?: number; player?: number }) {
  const [r] = f.team
    ? await sql`SELECT count(*)::int played, count(*) FILTER (WHERE winner = ${f.team})::int won, count(*) FILTER (WHERE winner = ${f.team} AND lan)::int lan_won
        FROM match WHERE status = 'finished' AND ${f.team} IN (team_a, team_b)`
    : await sql`SELECT count(*)::int played, count(*) FILTER (WHERE m.winner = mp.team_id)::int won, count(*) FILTER (WHERE m.winner = mp.team_id AND m.lan)::int lan_won
        FROM match_player mp JOIN match m ON m.id = mp.match_id WHERE mp.player_id = ${f.player!} AND m.status = 'finished'`;
  return r as unknown as { played: number; won: number; lan_won: number };
}

export const teamRoster = (team: number) => sql`
  SELECT p.slug, p.nickname, min(m.played_on) first_seen, max(m.played_on) last_seen, count(*)::int played
  FROM match_player mp JOIN match m ON m.id = mp.match_id JOIN player p ON p.id = mp.player_id
  WHERE mp.team_id = ${team} GROUP BY p.id ORDER BY max(m.played_on) DESC, count(*) DESC`;

export const playerStints = (player: number) => sql`
  SELECT t.slug, t.name, min(m.played_on) first_seen, max(m.played_on) last_seen, count(*)::int played,
    count(*) FILTER (WHERE m.winner = mp.team_id)::int won
  FROM match_player mp JOIN match m ON m.id = mp.match_id JOIN team t ON t.id = mp.team_id
  WHERE mp.player_id = ${player} GROUP BY t.id ORDER BY max(m.played_on) DESC`;

export const playerByYear = (player: number) => sql`
  SELECT extract(year FROM m.played_on)::int y, count(*)::int played, count(*) FILTER (WHERE m.winner = mp.team_id)::int won
  FROM match_player mp JOIN match m ON m.id = mp.match_id WHERE mp.player_id = ${player} GROUP BY 1 ORDER BY 1 DESC`;

export const teammates = (player: number) => sql`
  SELECT p.slug, p.nickname, count(*)::int together FROM match_player me
  JOIN match_player o ON o.match_id = me.match_id AND o.team_id = me.team_id AND o.player_id <> me.player_id
  JOIN player p ON p.id = o.player_id WHERE me.player_id = ${player} GROUP BY p.id ORDER BY together DESC, p.nick_key LIMIT 30`;

export const rankingDates = async (region: string) =>
  (await sql`SELECT DISTINCT as_of FROM ranking_entry WHERE region = ${region} ORDER BY as_of DESC`).map((r) => r.as_of as string);

export const ranking = (region: string, asOf: string, prev: string | null, limit = 500) => sql`
  SELECT r.position, r.points, r.roster, r.source_url, t.slug, t.name,
    (SELECT min(p.position) FROM ranking_entry p WHERE p.team_id = r.team_id AND p.region = r.region AND p.as_of = ${prev}) previous
  FROM ranking_entry r JOIN team t ON t.id = r.team_id
  WHERE r.source = 'vrs' AND r.region = ${region} AND r.as_of = ${asOf} ORDER BY r.position LIMIT ${limit}`;

export const teamRankHistory = async (team: number) =>
  (await sql`SELECT as_of, min(position)::int position, max(points)::int points FROM ranking_entry
    WHERE team_id = ${team} AND region = 'global' GROUP BY as_of ORDER BY as_of`) as unknown as { as_of: string; position: number; points: number }[];

export const headToHeadPlayers = async (a: number, b: number) => (await sql`
  SELECT (x.team_id = y.team_id) together, count(*)::int played, count(*) FILTER (WHERE m.winner = x.team_id)::int a_won
  FROM match_player x JOIN match_player y ON y.match_id = x.match_id AND y.player_id = ${b}
  JOIN match m ON m.id = x.match_id WHERE x.player_id = ${a} GROUP BY 1`) as unknown as { together: boolean; played: number; a_won: number }[];

export interface MoveRow { player: string; player_slug: string; from_name: string; from_slug: string; to_name: string; to_slug: string; last_at_from: string; first_at_to: string }
export const moves = (f: { team?: number; player?: number; limit?: number; page?: number; from?: string | null; to?: string | null } = {}) => sql<MoveRow[]>`
  SELECT p.nickname player, p.slug player_slug, a.name from_name, a.slug from_slug, b.name to_name, b.slug to_slug, r.last_at_from, r.first_at_to
  FROM roster_move r JOIN player p ON p.id = r.player_id JOIN team a ON a.id = r.from_team JOIN team b ON b.id = r.to_team
  WHERE true ${f.team ? sql`AND ${f.team} IN (r.from_team, r.to_team)` : sql``} ${f.player ? sql`AND r.player_id = ${f.player}` : sql``}
  ${f.from ? sql`AND r.first_at_to >= ${f.from}` : sql``} ${f.to ? sql`AND r.first_at_to <= ${f.to}` : sql``}
  ORDER BY r.first_at_to DESC, p.nick_key, p.id LIMIT ${f.limit ?? PAGE} OFFSET ${((f.page ?? 1) - 1) * (f.limit ?? PAGE)}`;

export const awards = (type: "player" | "organization", id: number) =>
  sql`SELECT DISTINCT name, year, source_url FROM award WHERE entity_type = ${type} AND entity_id = ${id} ORDER BY year DESC NULLS LAST, name`;

/** Latest results between two teams of the current top 50, which is what most visitors recognise. */
export const notableResults = (limit = 10) => sql<MatchRow[]>`${MATCH}
  WHERE m.status = 'finished' AND m.winner IS NOT NULL AND (SELECT count(DISTINCT r.team_id) FROM ranking_entry r WHERE r.region = 'global' AND r.position <= 50
    AND r.as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global') AND r.team_id IN (m.team_a, m.team_b)) = 2
  ORDER BY m.played_on DESC, m.id DESC LIMIT ${limit}`;

/** Latest finished and scheduled matches of followed teams and players, for the opt-in alerts. */
export async function updates(teamSlugs: string[], playerSlugs: string[]) {
  return sql`SELECT m.id, m.status, m.played_on, a.name a, b.name b, w.name winner
    FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b LEFT JOIN team w ON w.id = m.winner
    WHERE m.status IN ('finished', 'scheduled', 'running') AND (a.slug = ANY(${teamSlugs}) OR b.slug = ANY(${teamSlugs})
      OR m.id IN (SELECT mp.match_id FROM match_player mp JOIN player p ON p.id = mp.player_id WHERE p.slug = ANY(${playerSlugs})))
    ORDER BY m.played_on DESC, m.id DESC LIMIT 20`;
}

/** Running or starting within `days`. Old "scheduled" rows the source never closed are left out. */
export const upcoming = (days = 30) => sql<MatchRow[]>`${MATCH} WHERE m.status IN ('scheduled', 'running')
  AND m.starts_at >= now() - interval '6 hours' AND m.starts_at < now() + make_interval(days => ${days})
  ORDER BY m.starts_at, m.id LIMIT 3000`;

/** Upcoming matches with what a newcomer needs: rankings, event stage and where each result leads. */
export async function upcomingDetailed(filter: { id?: number; days?: number; finishedDays?: number } = {}) {
  const rows = filter.id ? await sql<MatchRow[]>`${MATCH} WHERE m.id = ${filter.id}`
    : filter.finishedDays ? await sql<MatchRow[]>`${MATCH} WHERE m.status = 'finished' AND m.played_on >= current_date - ${filter.finishedDays}::int
        ORDER BY m.starts_at DESC NULLS LAST, m.played_on DESC, m.id DESC LIMIT 200`
    : await upcoming(filter.days ?? 30);
  const list = rows as unknown as (MatchRow & { dedup_key: string; stage_id: number | null; label: string | null; best_of: number | null; streams: Stream[] | null })[];
  const stageIds = [...new Set(list.map((m) => m.stage_id).filter((x): x is number => x !== null))];
  const psIds = list.filter((m) => m.dedup_key.startsWith("pandascore:")).map((m) => Number(m.dedup_key.split(":")[1]));
  const teamIds = [...new Set(list.flatMap((m) => [m.team_a, m.team_b]).filter((x): x is number => x !== null))];
  const [ranks, stages, links, linked, table] = await Promise.all([
    sql`SELECT team_id, min(position)::int position FROM ranking_entry WHERE region = 'global' AND team_id = ANY(${teamIds})
      AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global') GROUP BY team_id`,
    sql`SELECT * FROM stage WHERE serie_id IN (SELECT serie_id FROM stage WHERE ps_id = ANY(${stageIds})) ORDER BY starts_at, name`,
    sql`SELECT * FROM bracket_link WHERE from_ps = ANY(${psIds})`,
    sql`SELECT DISTINCT stage_id FROM bracket_link WHERE stage_id = ANY(${stageIds})`,
    sql`SELECT s.stage_id, s.rank, s.wins, s.losses, t.name, t.slug, t.id team_id FROM standing s JOIN team t ON t.id = s.team_id
      WHERE s.stage_id = ANY(${stageIds}) ORDER BY s.rank, t.name`,
  ]);
  const [rated, forms, meetings] = await Promise.all([
    sql`SELECT team_id, rating, games, last_played FROM team_rating WHERE team_id = ANY(${teamIds})`,
    sql`SELECT t team_id, array_agg(won ORDER BY played_on DESC, id DESC) won FROM (
        SELECT t, m.winner = t won, m.played_on, m.id, row_number() OVER (PARTITION BY t ORDER BY m.played_on DESC, m.id DESC) n
        FROM unnest(${teamIds}::int[]) t JOIN match m ON t IN (m.team_a, m.team_b) WHERE m.origin = 'vrs' AND m.winner IS NOT NULL) x
      WHERE n <= 10 GROUP BY t`,
    sql`SELECT team_a, team_b, winner FROM match WHERE origin = 'vrs' AND winner IS NOT NULL AND team_a = ANY(${teamIds}) AND team_b = ANY(${teamIds})`,
  ]);
  const side = (id: number | null, name: string | null): Side | null => {
    const r = rated.find((x) => x.team_id === id);
    return r ? { name: name!, rating: r.rating, games: r.games, lastPlayed: r.last_played, form: forms.find((f) => f.team_id === id)?.won ?? [] } : null;
  };
  const rank = new Map(ranks.map((r) => [r.team_id, r.position as number]));
  const byStage = new Map(stages.map((s) => [s.ps_id, s]));
  const known = new Set(linked.map((l) => l.stage_id));
  return list.map((m) => {
    const stage = m.stage_id === null ? null : byStage.get(m.stage_id) ?? null;
    const ps = Number(m.dedup_key.split(":")[1]);
    const next = (kind: string) => {
      const l = links.find((x) => x.from_ps === ps && x.kind === kind);
      return l ? { label: l.to_label as string, at: l.to_at as Date | null } : null;
    };
    return {
      ...m, stage, rankA: m.team_a === null ? null : rank.get(m.team_a) ?? null, rankB: m.team_b === null ? null : rank.get(m.team_b) ?? null,
      stages: stage ? stages.filter((s) => s.serie_id === stage.serie_id) : [],
      winnerNext: next("winner"), loserNext: next("loser"), bracketKnown: m.stage_id !== null && known.has(m.stage_id),
      table: table.filter((t) => t.stage_id === m.stage_id),
      estimate: m.status === "finished" ? null : estimate(side(m.team_a, m.a_name), side(m.team_b, m.b_name), {
        a: meetings.filter((x) => x.winner === m.team_a && [x.team_a, x.team_b].includes(m.team_b)).length,
        b: meetings.filter((x) => x.winner === m.team_b && [x.team_a, x.team_b].includes(m.team_a)).length,
      }, today()),
    };
  });
}
export type DetailedMatch = Awaited<ReturnType<typeof upcomingDetailed>>[number];
export interface Stream { url: string; language: string | null; official: boolean; main: boolean }

export const powerRanking = () => sql`
  SELECT t.slug, t.name, r.rating, r.games, r.last_played,
    (SELECT min(position) FROM ranking_entry e WHERE e.team_id = t.id AND region = 'global' AND as_of = (SELECT max(as_of) FROM ranking_entry)) valve
  FROM team_rating r JOIN team t ON t.id = r.team_id
  WHERE r.games >= 25 AND r.last_played >= (SELECT max(last_played) FROM team_rating) - 60 ORDER BY r.rating DESC, t.name LIMIT 50`;

/** Names starting with the text come first, then names containing it; busier entries break ties. */
export async function suggest(type: "team" | "player", q: string) {
  if (!q.trim()) return [];
  const start = like(q.trim()).slice(1), has = like(q.trim());
  return type === "team"
    ? sql`SELECT t.slug, t.name, t.logo_url logo, t.country hint FROM team t WHERE t.name ILIKE ${has}
        ORDER BY t.name ILIKE ${start} DESC, (SELECT count(*) FROM match m WHERE m.team_a = t.id) + (SELECT count(*) FROM match m WHERE m.team_b = t.id) DESC, t.name LIMIT 8`
    : sql`SELECT p.slug, p.nickname name, NULL logo, t.name hint FROM player p LEFT JOIN team t ON t.id = p.last_team WHERE p.nickname ILIKE ${has}
        ORDER BY p.nickname ILIKE ${start} DESC, p.last_seen DESC NULLS LAST, p.nickname LIMIT 8`;
}

export const countries = async (table: "team" | "player" | "organization") =>
  (await sql`SELECT DISTINCT country FROM ${sql(table)} WHERE country IS NOT NULL ORDER BY country`).map((r) => r.country as string);
