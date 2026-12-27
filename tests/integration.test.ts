import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

// a throwaway database, so tests never touch imported data
const admin = postgres("postgres://postgres:atlas@127.0.0.1:5433/postgres", { onnotice: () => {} });
process.env.DATABASE_URL = "postgres://postgres:atlas@127.0.0.1:5433/atlas_test";
delete process.env.PANDASCORE_TOKEN;
let sql: typeof import("../src/lib/db.ts").sql;
const root = fileURLToPath(new URL("./fixtures/vrs", import.meta.url));
const counts = async () => (await sql`SELECT (SELECT count(*)::int FROM match) m, (SELECT count(*)::int FROM match_player) l, (SELECT count(*)::int FROM ranking_entry) r, (SELECT count(*)::int FROM player) p`)[0];

before(async () => {
  await admin.unsafe("DROP DATABASE IF EXISTS atlas_test");
  await admin.unsafe("CREATE DATABASE atlas_test");
  ({ sql } = await import("../src/lib/db.ts"));
  await (await import("../src/ingest/migrate.ts")).migrate();
});
after(async () => { await sql.end(); await admin.unsafe("DROP DATABASE atlas_test"); await admin.end(); });

test("AC-002 sides and snapshots, including a renamed team, store each match once", async () => {
  const { importVrs } = await import("../src/ingest/vrs.ts");
  const stats = await importVrs(root);
  assert.equal(stats.snapshots, 2);
  assert.deepEqual({ ...(await counts()) }, { m: 2, l: 20, r: 4, p: 10 });
  const [former] = await sql`SELECT a.name, b.name was FROM team_former f JOIN team a ON a.id = f.team_id JOIN team b ON b.id = f.former_id`;
  assert.deepEqual({ ...former }, { name: "Bravo Reborn", was: "Bravo" });
});
test("AC-003 a second run skips finished snapshots and changes nothing", async () => {
  const { importVrs } = await import("../src/ingest/vrs.ts");
  const before = await counts();
  assert.equal((await importVrs(root)).skipped, 2);
  assert.deepEqual(await counts(), before);
});
test("AC-004 / AC-005 failures are isolated; missing credentials run nothing", async () => {
  const { runProviders } = await import("../src/ingest/runner.ts");
  const base = { name: "", capabilities: [], attribution: "", terms: "" };
  await runProviders([
    { ...base, id: "boom", requiredEnv: [], sync: async () => { throw new Error("provider down"); } },
    { ...base, id: "needs-key", requiredEnv: ["PANDASCORE_TOKEN"], sync: async () => assert.fail("must not run") },
    { ...base, id: "fine", requiredEnv: [], sync: async () => ({ items: 1 }) },
  ]);
  const runs = await sql`SELECT source, status FROM sync_run ORDER BY id`;
  assert.deepEqual(runs.map((r) => `${r.source}:${r.status}`), ["boom:failed", "fine:ok"]);
});
test("PandaScore mapping (fixture only, not the live API)", async () => {
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  const m = { id: 5, status: "not_started", begin_at: null, scheduled_at: "2027-01-02T18:00:00Z", winner_id: null,
    opponents: [{ opponent: { id: 1, name: "Alpha Esports" } }, { opponent: { id: 2, name: "Charlie" } }],
    results: [{ team_id: 1, score: 0 }], streams_list: [{ raw_url: "javascript:x", main: true }] };
  assert.equal(await savePandaMatches([m, { ...m, id: 6, opponents: [] }]), 1);
  assert.equal(await savePandaMatches([{ ...m, status: "finished", winner_id: 1, results: [{ team_id: 1, score: 2 }, { team_id: 2, score: 1 }] }]), 1);
  const rows = await sql`SELECT m.status, m.score_a, m.score_b, m.stream_url, t.name FROM match m JOIN team t ON t.id = m.winner WHERE dedup_key = 'pandascore:5'`;
  assert.deepEqual({ ...rows[0] }, { status: "finished", score_a: 2, score_b: 1, stream_url: null, name: "Alpha" });
});
test("players of other games never enter the database", async () => {
  const { applyPlayers } = await import("../src/ingest/wikidata.ts");
  const p = (id: string, nick: string, cs: boolean) => ({ id, nick, cs, realName: null, country: null, birth: null, teams: [] });
  await applyPlayers([p("Q1", "moba-only", false), p("Q2", "cs-player", true)]);
  assert.deepEqual((await sql`SELECT nickname FROM player WHERE origin = 'wikidata'`).map((r) => r.nickname), ["cs-player"]);
});
