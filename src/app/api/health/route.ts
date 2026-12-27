import { sql } from "../../../lib/db.ts";

export const dynamic = "force-dynamic";

/** For uptime monitors. Ages only: no error text or configuration. */
export async function GET() {
  try {
    const rows = await sql`SELECT source, extract(epoch FROM now() - max(finished_at))::int age FROM sync_run WHERE status = 'ok' GROUP BY source`;
    return Response.json({ ok: true, secondsSinceSync: Object.fromEntries(rows.map((r) => [r.source, r.age])) });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
