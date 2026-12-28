/** Tournaments as seen in recorded matches: the schedule feed names the event of each match it lists. */
import { sql } from "./db.ts";
import { slugify } from "./text.ts";

export interface Tournament {
  name: string; slug: string; first: string; last: string; matches: number; open: number; teams: number;
  tier: string | null; stage_id: number | null; winner: string | null; winner_slug: string | null;
}

export async function tournaments(name?: string): Promise<Tournament[]> {
  const rows = await sql<Omit<Tournament, "slug">[]>`
    WITH m AS (
      SELECT m.*, s.tier, s.has_bracket FROM match m LEFT JOIN stage s ON s.ps_id = m.stage_id
      WHERE m.event_name IS NOT NULL AND m.status <> 'canceled' ${name ? sql`AND m.event_name = ${name}` : sql``}),
    sides AS (SELECT m.event_name, count(DISTINCT t)::int teams FROM m CROSS JOIN LATERAL (VALUES (m.team_a), (m.team_b)) v(t) GROUP BY 1)
    SELECT m.event_name AS name, min(m.played_on) AS first, max(m.played_on) AS last, count(*)::int matches,
      count(*) FILTER (WHERE m.status IN ('scheduled', 'running') AND m.played_on >= current_date - 1)::int AS open,
      max(sides.teams) AS teams, min(m.tier) AS tier,
      (array_agg(m.stage_id ORDER BY m.played_on DESC) FILTER (WHERE m.has_bracket))[1] AS stage_id,
      (array_agg(t.name) FILTER (WHERE m.label ILIKE 'grand final%' AND t.name IS NOT NULL))[1] AS winner,
      (array_agg(t.slug) FILTER (WHERE m.label ILIKE 'grand final%' AND t.slug IS NOT NULL))[1] AS winner_slug
    FROM m JOIN sides USING (event_name) LEFT JOIN team t ON t.id = m.winner
    GROUP BY m.event_name ORDER BY max(m.played_on) DESC, m.event_name`;
  return rows.map((r) => ({ ...r, slug: slugify(r.name) }));
}

export async function tournamentBySlug(slug: string) {
  const names = await sql`SELECT DISTINCT event_name FROM match WHERE event_name IS NOT NULL`;
  const found = names.find((n) => slugify(n.event_name) === slug);
  return found ? (await tournaments(found.event_name))[0] ?? null : null;
}

/** PandaScore's tiers, best first. */
export const TIERS: Record<string, string> = { s: "Elite", a: "Big event", b: "Established", c: "Regional", d: "Small event" };
