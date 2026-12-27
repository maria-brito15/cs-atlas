import { sql } from "./db.ts";

export async function calendarItems(from: string) {
  const events = await sql`SELECT slug, name, starts_on, ends_on FROM event WHERE coalesce(ends_on, starts_on) >= ${from} ORDER BY starts_on LIMIT 300`;
  const games = await sql`SELECT m.id, m.starts_at, a.name a, b.name b FROM match m JOIN team a ON a.id = m.team_a JOIN team b ON b.id = m.team_b
    WHERE m.status = 'scheduled' AND m.starts_at >= ${from} ORDER BY m.starts_at LIMIT 300`;
  return { events, games };
}
