import { readdirSync, readFileSync } from "node:fs";
import { sql } from "../lib/db.ts";

export async function migrate() {
  await sql`CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY)`;
  const dir = new URL("../../db/migrations/", import.meta.url);
  for (const name of readdirSync(dir).sort()) {
    if ((await sql`SELECT 1 FROM schema_migration WHERE name = ${name}`).length) continue;
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync(new URL(name, dir), "utf8"));
      await tx`INSERT INTO schema_migration VALUES (${name})`;
    });
    console.log("applied", name);
  }
}

if (import.meta.main) { await migrate(); await sql.end(); }
