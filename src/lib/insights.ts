import { sql } from "./db.ts";

export const RANGES = { "90": "Last 90 days", "365": "Last 12 months", all: "All recorded" } as const;
export type Range = keyof typeof RANGES;
export const range = (v: unknown): Range => (typeof v === "string" && Object.hasOwn(RANGES, v) ? (v as Range) : "all");

export interface Tally { played: number; won: number }
export type Who = { player: number } | { team: number };

/** The finished matches of a player or team, seen from their side. */
const mine = (who: Who, days: number | null) => "player" in who
  ? sql`SELECT m.*, mp.team_id side FROM match_player mp JOIN match m ON m.id = mp.match_id
      WHERE mp.player_id = ${who.player} AND m.status = 'finished' ${days ? sql`AND m.played_on >= current_date - ${days}::int` : sql``}`
  : sql`SELECT m.*, ${who.team}::int side FROM match m
      WHERE ${who.team} IN (m.team_a, m.team_b) AND m.status = 'finished' ${days ? sql`AND m.played_on >= current_date - ${days}::int` : sql``}`;

const TALLY = sql`count(*)::int played, count(*) FILTER (WHERE winner = side)::int won`;

export async function splits(who: Who, r: Range) {
  const days = r === "all" ? null : Number(r);
  const [context, months, opponents] = await Promise.all([
    sql`WITH m AS (${mine(who, days)}),
      rk AS (SELECT team_id, position FROM ranking_entry WHERE region = 'global' AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global')),
      v AS (SELECT m.*, rk.position FROM m LEFT JOIN rk ON rk.team_id = CASE WHEN m.team_a = m.side THEN m.team_b ELSE m.team_a END)
      SELECT label, played, won FROM (
        SELECT 1 o, 'All matches' label, ${TALLY} FROM v
        UNION ALL SELECT 2, 'On LAN', ${TALLY} FROM v WHERE lan
        UNION ALL SELECT 3, 'Online', ${TALLY} FROM v WHERE lan IS NOT TRUE
        UNION ALL SELECT 4, 'Against today''s top 10', ${TALLY} FROM v WHERE position <= 10
        UNION ALL SELECT 5, 'Against today''s top 30', ${TALLY} FROM v WHERE position <= 30
      ) x ORDER BY o`,
    sql`WITH m AS (${mine(who, days)}) SELECT to_char(played_on, 'YYYY-MM') AS month, ${TALLY} FROM m GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
    sql`WITH m AS (${mine(who, days)}) SELECT t.slug, t.name, ${TALLY} FROM m
      JOIN team t ON t.id = CASE WHEN m.team_a = m.side THEN m.team_b ELSE m.team_a END GROUP BY t.id ORDER BY count(*) DESC, t.name LIMIT 8`,
  ]);
  return {
    context: context as unknown as (Tally & { label: string })[],
    months: (months as unknown as (Tally & { month: string })[]).slice().reverse(),
    opponents: opponents as unknown as (Tally & { slug: string; name: string })[],
  };
}

export interface MajorRun extends Tally { year: number; event: string; game: string; source_url: string; team: string; slug: string; finish: "Champion" | "Runner-up" | "Played" }

/** Majors this player or team appears in, known only where the map-score import matched the Major's matches. */
export async function majorRuns(who: Who): Promise<MajorRun[]> {
  return sql<MajorRun[]>`WITH m AS (${mine(who, null)})
    SELECT c.year, c.event, c.game, m.map_source source_url, t.name team, t.slug, count(*)::int played, count(*) FILTER (WHERE m.winner = m.side)::int won,
      CASE WHEN lower(c.winner) = lower(t.name) OR lower(c.winner) = lower('Team ' || t.name) THEN 'Champion'
           WHEN lower(c.runner_up) = lower(t.name) OR lower(c.runner_up) = lower('Team ' || t.name) THEN 'Runner-up' ELSE 'Played' END finish
    FROM m JOIN champion c ON c.series = 'Major' AND m.map_source = 'https://en.wikipedia.org/wiki/' || replace(c.article, ' ', '_')
    JOIN team t ON t.id = m.side GROUP BY c.ord, c.year, c.event, c.game, c.winner, c.runner_up, m.map_source, t.id ORDER BY c.ord DESC`;
}

/** Major MVP awards, matched on the quoted nickname. */
export const mvpAwards = (nickname: string) => sql<{ year: number; event: string; winner: string }[]>`
  SELECT year, event, winner FROM champion WHERE series = 'Major' AND position(lower(${`"${nickname}"`}) IN lower(mvp)) > 0 ORDER BY ord DESC`;

/** Majors won by a player, from the published winning rosters. A shared nickname is credited to the player with the most matches. */
export const majorTitles = (player: number) => sql<{ year: number; event: string; game: string; winner: string; result: string | null }[]>`
  SELECT c.year, c.event, c.game, c.winner, c.result FROM champion c JOIN player p ON p.id = ${player}
  WHERE c.series = 'Major' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(c.roster) r WHERE lower(r) = lower(p.nickname))
    AND p.id = (SELECT o.id FROM player o WHERE lower(o.nickname) = lower(p.nickname) ORDER BY (SELECT count(*) FROM match_player WHERE player_id = o.id) DESC, o.id LIMIT 1)
  ORDER BY c.ord DESC`;

/** Titles by the name the champion list uses, including Majors from before match lineups were recorded. */
export const teamTitles = (name: string) => sql<{ series: string; year: number; event: string; result: string | null }[]>`
  SELECT series, year, event, result FROM champion WHERE lower(winner) IN (lower(${name}), lower(${"Team " + name})) ORDER BY year DESC, ord DESC`;

/** Map record of a team in Major matches with round scores. */
export const teamMaps = (team: number) => sql<{ map: string; played: number; won: number; rounds_for: number; rounds_against: number }[]>`
  SELECT x->>'map' AS map, count(*)::int played,
    count(*) FILTER (WHERE (m.team_a = ${team}) = ((x->>'a')::int > (x->>'b')::int))::int won,
    sum(CASE WHEN m.team_a = ${team} THEN (x->>'a')::int ELSE (x->>'b')::int END)::int rounds_for,
    sum(CASE WHEN m.team_a = ${team} THEN (x->>'b')::int ELSE (x->>'a')::int END)::int rounds_against
  FROM match m, jsonb_array_elements(m.map_scores) x
  WHERE ${team} IN (m.team_a, m.team_b) AND x->>'map' IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC, 1`;

export const lineupCards = (team: number, lastSeen: string) => sql<{ slug: string; nickname: string; real_name: string | null; country: string | null; birth_date: string | null; photo_url: string | null }[]>`
  SELECT DISTINCT p.slug, p.nickname, p.real_name, p.country, p.birth_date, p.photo_url FROM match_player mp
  JOIN match m ON m.id = mp.match_id JOIN player p ON p.id = mp.player_id
  WHERE mp.team_id = ${team} AND m.played_on = ${lastSeen} ORDER BY p.nickname`;

/** Best win rate over the last 180 days among players with at least 20 recorded matches. */
export const playerLeaders = () => sql<{ slug: string; nickname: string; country: string | null; photo_url: string | null; team: string; played: number; won: number }[]>`
  SELECT p.slug, p.nickname, p.country, p.photo_url, (SELECT name FROM team WHERE id = p.last_team) team, count(*)::int played, count(*) FILTER (WHERE m.winner = mp.team_id)::int won
  FROM match_player mp JOIN match m ON m.id = mp.match_id JOIN player p ON p.id = mp.player_id
  WHERE m.status = 'finished' AND m.played_on >= current_date - 180 AND NOT p.uncertain
    AND p.last_team IN (SELECT team_id FROM ranking_entry WHERE region = 'global' AND position <= 30 AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global'))
  GROUP BY p.id HAVING count(*) >= 20 ORDER BY count(*) FILTER (WHERE m.winner = mp.team_id)::float / count(*) DESC, count(*) DESC, p.id LIMIT 10`;
