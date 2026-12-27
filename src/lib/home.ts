/** Figures for the optional home panels, all worked out from recorded matches. */
import { sql } from "./db.ts";

const RANK = sql`(SELECT team_id, min(position)::int position FROM ranking_entry WHERE region = 'global'
  AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global') GROUP BY team_id)`;

/** Wins by a team ranked far below the one it beat (latest ranking). */
export const upsets = (days = 45) => sql`
  SELECT m.id, m.played_on, w.name winner, l.name loser, rw.position winner_rank, rl.position loser_rank
  FROM match m JOIN team w ON w.id = m.winner JOIN team l ON l.id = CASE WHEN m.winner = m.team_a THEN m.team_b ELSE m.team_a END
    JOIN ${RANK} rw ON rw.team_id = w.id JOIN ${RANK} rl ON rl.team_id = l.id
  WHERE m.played_on >= current_date - ${days}::int AND rw.position - rl.position >= 15 AND rl.position <= 30
  ORDER BY rw.position - rl.position DESC, m.played_on DESC LIMIT 6`;

/** Ranked teams on the longest current winning runs. */
export const streaks = () => sql`
  WITH games AS (
    SELECT t, m.winner = t won, row_number() OVER (PARTITION BY t ORDER BY m.played_on DESC, m.id DESC) n
    FROM match m CROSS JOIN LATERAL (VALUES (m.team_a), (m.team_b)) v(t)
    WHERE m.winner IS NOT NULL AND m.played_on >= current_date - 120)
  SELECT t.slug, t.name, coalesce(min(n) FILTER (WHERE NOT won) - 1, count(*))::int streak
  FROM games g JOIN team t ON t.id = g.t JOIN ${RANK} r ON r.team_id = g.t WHERE r.position <= 100
  GROUP BY t.id HAVING coalesce(min(n) FILTER (WHERE NOT won) - 1, count(*)) >= 3 ORDER BY streak DESC, min(r.position) LIMIT 8`;

export const busiestWinners = (days = 60) => sql`
  SELECT t.slug, t.name, count(*) FILTER (WHERE m.winner = t.id)::int won, count(*)::int played
  FROM match m JOIN team t ON t.id IN (m.team_a, m.team_b) JOIN ${RANK} r ON r.team_id = t.id
  WHERE m.winner IS NOT NULL AND m.played_on >= current_date - ${days}::int AND r.position <= 50
  GROUP BY t.id ORDER BY won DESC, played, t.name LIMIT 8`;

/** How often each map was played in Major matches that have Wikipedia scores. */
export const mapPicks = () => sql`
  SELECT x->>'map' map, count(*)::int played, round(avg((x->>'a')::int + (x->>'b')::int))::int rounds
  FROM match m CROSS JOIN LATERAL jsonb_array_elements(m.map_scores) x
  WHERE x->>'map' IS NOT NULL AND m.played_on >= current_date - 420 GROUP BY 1 ORDER BY 2 DESC, 1`;

export const thisDay = () => sql`
  SELECT m.id, m.played_on, a.name a, b.name b, w.name winner
  FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b JOIN team w ON w.id = m.winner
    JOIN ${RANK} ra ON ra.team_id = a.id JOIN ${RANK} rb ON rb.team_id = b.id
  WHERE to_char(m.played_on, 'MM-DD') = to_char(current_date, 'MM-DD') AND m.played_on < current_date
  ORDER BY ra.position + rb.position LIMIT 6`;

export const recentBrackets = () => sql`
  SELECT s.ps_id, s.league, s.serie, s.name FROM stage s WHERE EXISTS (SELECT 1 FROM bracket_link l WHERE l.stage_id = s.ps_id)
  ORDER BY s.starts_at DESC NULLS LAST LIMIT 6`;

/** A different well-known player each day. */
export const spotlight = async () => (await sql`
  SELECT p.slug, p.nickname, p.real_name, p.country, t.name team, pr.summary
  FROM profile pr JOIN player p ON p.id = pr.entity_id LEFT JOIN team t ON t.id = p.last_team
  WHERE pr.entity_type = 'player' AND pr.summary IS NOT NULL
  ORDER BY md5(p.slug || current_date::text) LIMIT 1`)[0] ?? null;
