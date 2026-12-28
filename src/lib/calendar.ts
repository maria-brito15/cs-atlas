import { sql } from "./db.ts";
import { tournaments } from "./tournaments.ts";

export async function calendarItems(from: string) {
  const archive = await sql`SELECT slug, name, starts_on, ends_on FROM event WHERE coalesce(ends_on, starts_on) >= ${from} ORDER BY starts_on LIMIT 300`;
  const games = await sql`SELECT m.id, m.starts_at, coalesce(a.name, 'TBD') a, coalesce(b.name, 'TBD') b FROM match m LEFT JOIN team a ON a.id = m.team_a LEFT JOIN team b ON b.id = m.team_b
    WHERE m.status = 'scheduled' AND m.starts_at >= ${from} ORDER BY m.starts_at LIMIT 300`;
  // tournaments named on recorded matches are newer than the Wikidata list
  const seen = (await tournaments()).filter((t) => t.last >= from).map((t) => ({ slug: t.slug, name: t.name, starts_on: t.first, ends_on: t.last }));
  const events = [...seen, ...archive.filter((e) => !seen.some((t) => t.slug === e.slug))]
    .sort((a, b) => String(a.starts_on).localeCompare(String(b.starts_on))).slice(0, 300);
  return { events, games };
}
