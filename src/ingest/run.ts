// node src/ingest/run.ts [source...] [--every 6h]
import { sql } from "../lib/db.ts";
import { providers } from "./registry.ts";
import { runProviders } from "./runner.ts";
import { derive } from "./derive.ts";
import { migrate } from "./migrate.ts";

const args = process.argv.slice(2);
const i = args.indexOf("--every");
const every = i >= 0 ? args.splice(i, 2)[1] : null;
const hours = every ? Number(every.replace(/h$/, "")) : 0;
if (every && !(hours >= 1)) throw new Error("--every expects whole hours, e.g. 6h");
const list = args.length ? providers.filter((p) => args.includes(p.id)) : providers;
if (!list.length) throw new Error(`unknown source; choose from ${providers.map((p) => p.id).join(", ")}`);

await migrate();
do {
  await runProviders(list);
  console.log("derived", await derive());
  if (hours) await new Promise((r) => setTimeout(r, hours * 3_600_000));
} while (hours);
await sql.end();
