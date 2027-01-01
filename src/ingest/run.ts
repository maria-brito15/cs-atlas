// node src/ingest/run.ts [source...] [--every 6h]
import { sql } from "../lib/db.ts";
import { providers } from "./registry.ts";
import { runProviders } from "./runner.ts";
import { derive } from "./derive.ts";
import { notify } from "./notify.ts";
import { migrate } from "./migrate.ts";

const args = process.argv.slice(2);
const i = args.indexOf("--every");
const every = i >= 0 ? args.splice(i, 2)[1] : null;
const unit = /^(\d+)([hm])$/.exec(every ?? "");
const wait = unit ? Number(unit[1]) * (unit[2] === "h" ? 3_600_000 : 60_000) : 0;
if (every && !(wait >= 300_000)) throw new Error("--every expects at least 5m, e.g. 5m or 6h");
const list = args.length ? providers.filter((p) => args.includes(p.id)) : providers;
if (!list.length) throw new Error(`unknown source; choose from ${providers.map((p) => p.id).join(", ")}`);

await migrate();
do {
  const failed = await runProviders(list);
  // a single run reports the failure to whoever started it, such as GitHub Actions; the worker just tries again later
  if (failed.length && !wait) process.exitCode = 1;
  console.log("derived", await derive());
  try {
    const n = await notify();
    if (n) console.log(`emailed ${n} match updates`);
  } catch (e) {
    console.error("email failed:", e instanceof Error ? e.message : e);
  }
  if (wait) await new Promise((r) => setTimeout(r, wait));
} while (wait);
await sql.end();
