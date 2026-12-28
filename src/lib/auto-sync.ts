/** The server's own data check: at start and then hourly, runs the sync when a source is a day old. */
import { spawn } from "node:child_process";
import { sql } from "./db.ts";
import { syncDue, type SourceRun } from "./sync-due.ts";

let running = false;

async function check() {
  if (running) return;
  try {
    const runs = await sql<SourceRun[]>`SELECT source, max(started_at) last_try, max(finished_at) FILTER (WHERE status = 'ok') last_ok,
        bool_or(status = 'running' AND started_at > now() - interval '1 hour') busy FROM sync_run GROUP BY source`
      // no table yet: the sync creates it
      .catch((e) => { if (e.code === "42P01") return [] as SourceRun[]; throw e; });
    if (!syncDue(runs)) return;
    running = true;
    console.log("data check: out of date, syncing in the background");
    // its own process, so a long import never slows the pages down
    spawn(process.execPath, ["src/ingest/run.ts"], { stdio: "inherit" })
      .on("error", (e) => { running = false; console.error("data check:", e.message); })
      .on("exit", (code) => { running = false; console.log(`data check: sync ended (${code})`); });
  } catch (e) {
    console.error("data check:", e instanceof Error ? e.message : e);
  }
}

export function startAutoSync() {
  void check();
  setInterval(check, 3_600_000).unref();
}
