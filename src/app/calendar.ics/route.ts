import { calendarItems } from "../../lib/calendar.ts";
import { toIcs } from "../../lib/ics.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  const { events, games } = await calendarItems(new Date().toISOString().slice(0, 10));
  const body = toIcs([
    ...events.map((e) => ({ uid: `event-${e.slug}`, title: e.name, start: e.starts_on as string, end: e.ends_on })),
    ...games.map((g) => ({ uid: `match-${g.id}`, title: `${g.a} vs ${g.b}`, start: g.starts_at as Date })),
  ]);
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="cs-atlas.ics"' } });
}
