import { sql } from "../lib/db.ts";
import { missingEnv } from "./catalog.ts";
import type { Provider } from "./provider.ts";

/** Runs each source on its own, so one failure does not stop the others. Returns the ids that failed. */
export async function runProviders(list: Provider[]): Promise<string[]> {
  const failed: string[] = [];
  for (const p of list) {
    if (missingEnv(p).length) { console.log(`${p.id}: awaiting credentials (${missingEnv(p).join(", ")})`); continue; }
    const [{ id }] = await sql`INSERT INTO sync_run (source) VALUES (${p.id}) RETURNING id`;
    try {
      const stats = await p.sync();
      await sql`UPDATE sync_run SET finished_at = now(), status = 'ok', stats = ${sql.json(stats)} WHERE id = ${id}`;
      console.log(p.id, "ok", stats);
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).slice(0, 500);
      await sql`UPDATE sync_run SET finished_at = now(), status = 'failed', error = ${msg} WHERE id = ${id}`;
      console.error(p.id, "failed:", msg);
      failed.push(p.id);
    }
  }
  return failed;
}
