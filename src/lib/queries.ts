import { sql } from "./db.ts";
import { like } from "./params.ts";

export const PAGE = 50;
export interface MatchRow {
  id: number; played_on: string; starts_at: Date | null; status: string; lan: boolean | null; event_name: string | null;
  score_a: number | null; score_b: number | null; winner: number | null; origin: string; source_url: string | null; stream_url: string | null; verified_at: Date;
  team_a: number; team_b: number; a_name: string; a_slug: string; b_name: string; b_slug: string;
}
const MATCH = sql`SELECT m.*, a.name a_name, a.slug a_slug, b.name b_name, b.slug b_slug
  FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b`;

export interface MatchFilter { team?: number; opponent?: number; player?: number; from?: string | null; to?: string | null; status?: string[]; lan?: boolean; page?: number; limit?: number }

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
    ORDER BY ${order} LIMIT ${limit} OFFSET ${((f.page ?? 1) - 1) * limit}`;
}

export async function match(id: number) {
  const [m] = await sql<MatchRow[]>`${MATCH} WHERE m.id = ${id}`;
  if (!m) return null;
  const lineup = await sql`SELECT p.slug, p.nickname, mp.team_id FROM match_player mp JOIN player p ON p.id = mp.player_id WHERE mp.match_id = ${id} ORDER BY p.nick_key`;
  return { ...m, lineup };
}

export async function teamBySlug(slug: string) {
  return (await sql`SELECT * FROM team WHERE slug = ${slug.replaceAll("\0", "")}`)[0] ?? null;
}
export async function playerBySlug(slug: string) {
  return (await sql`SELECT * FROM player WHERE slug = ${slug.replaceAll("\0", "")}`)[0] ?? null;
}

export const teams = (q: string, pg: number) => sql`
  SELECT t.slug, t.name, t.country, r.position, r.points,
    (SELECT count(*)::int FROM match m WHERE t.id IN (m.team_a, m.team_b) AND m.status = 'finished') played
  FROM team t LEFT JOIN ranking_entry r ON r.team_id = t.id AND r.source = 'vrs' AND r.region = 'global'
    AND r.as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global')
  ${q ? sql`WHERE t.name ILIKE ${like(q)}` : sql``}
  ORDER BY r.position NULLS LAST, t.name, t.id LIMIT ${PAGE} OFFSET ${(pg - 1) * PAGE}`;

export const players = (q: string, pg: number) => sql`
  SELECT p.slug, p.nickname, p.real_name, p.country, p.uncertain, p.last_seen, t.name team, t.slug team_slug
  FROM player p LEFT JOIN team t ON t.id = p.last_team
  ${q ? sql`WHERE p.nickname ILIKE ${like(q)} OR p.real_name ILIKE ${like(q)}` : sql``}
  ORDER BY p.last_seen DESC NULLS LAST, p.nick_key, p.id LIMIT ${PAGE} OFFSET ${(pg - 1) * PAGE}`;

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
export const moves = (f: { team?: number; player?: number; limit?: number; page?: number } = {}) => sql<MoveRow[]>`
  SELECT p.nickname player, p.slug player_slug, a.name from_name, a.slug from_slug, b.name to_name, b.slug to_slug, r.last_at_from, r.first_at_to
  FROM roster_move r JOIN player p ON p.id = r.player_id JOIN team a ON a.id = r.from_team JOIN team b ON b.id = r.to_team
  WHERE true ${f.team ? sql`AND ${f.team} IN (r.from_team, r.to_team)` : sql``} ${f.player ? sql`AND r.player_id = ${f.player}` : sql``}
  ORDER BY r.first_at_to DESC, p.nick_key, p.id LIMIT ${f.limit ?? PAGE} OFFSET ${((f.page ?? 1) - 1) * (f.limit ?? PAGE)}`;

export const awards = (type: "player" | "organization", id: number) =>
  sql`SELECT DISTINCT name, year, source_url FROM award WHERE entity_type = ${type} AND entity_id = ${id} ORDER BY year DESC NULLS LAST, name`;

/** Latest finished and scheduled matches of followed teams and players, for the opt-in alerts. */
export async function updates(teamSlugs: string[], playerSlugs: string[]) {
  return sql`SELECT m.id, m.status, m.played_on, a.name a, b.name b, w.name winner
    FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b LEFT JOIN team w ON w.id = m.winner
    WHERE m.status IN ('finished', 'scheduled', 'running') AND (a.slug = ANY(${teamSlugs}) OR b.slug = ANY(${teamSlugs})
      OR m.id IN (SELECT mp.match_id FROM match_player mp JOIN player p ON p.id = mp.player_id WHERE p.slug = ANY(${playerSlugs})))
    ORDER BY m.played_on DESC, m.id DESC LIMIT 20`;
}
