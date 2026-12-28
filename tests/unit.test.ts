import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseStandings, parseDetail, mergeMatches } from "../src/ingest/vrs-parse.ts";
import { corroborate, type WdPlayer } from "../src/ingest/wikidata.ts";
import { teamKey, uniqueSlug, httpsUrl } from "../src/lib/text.ts";
import { date, like, page } from "../src/lib/params.ts";
import { toIcs } from "../src/lib/ics.ts";
import { getJson } from "../src/ingest/http.ts";

const dir = new URL("./fixtures/vrs/live/2026/", import.meta.url);
const read = (f: string) => readFileSync(new URL(f, dir), "utf8");

test("AC-001 parses standings, matches, lineups and prizes", () => {
  assert.deepEqual(parseStandings(read("standings_global_2026_01_05.md"))[0].roster, ["a1", "a2", "a3", "a4", "a5"]);
  const d = parseDetail(read("details/2026_01_05/0001.md"));
  assert.equal(d.matches.length, 2);
  assert.equal(d.matches[0].lanWin, true);
  assert.deepEqual(d.prizes, [{ date: "2025-12-20", usd: 1000 }]);
});
test("a changed source format fails loudly", () => assert.throws(() => parseDetail("# nothing here")));
test("both sides of a match fold into one record", () => {
  const m = mergeMatches([parseDetail(read("details/2026_01_05/0001.md")), parseDetail(read("details/2026_01_05/0002.md"))], teamKey);
  assert.equal(m.length, 2);
  assert.equal(m[0].sides[1].roster.length, 5);
  assert.equal(m[0].keys.length, 2);
});
test("team keys stay conservative", () => {
  assert.equal(teamKey("FURIA Esports"), teamKey("FURIA"));
  assert.notEqual(teamKey("MOUZ NXT"), teamKey("MOUZ"));
  assert.notEqual(teamKey("FURIA Academy"), teamKey("FURIA"));
});
test("AC-006 a nickname alone never links a biography", () => {
  const c = (id: string, team: string): WdPlayer => ({ id, nick: "x", realName: null, country: null, birth: null, cs: true, teams: [{ name: team, start: null, end: null }] });
  assert.equal(corroborate([c("Q1", "Elsewhere")], new Set(["alpha"])), null);
  assert.equal(corroborate([c("Q1", "Alpha"), c("Q2", "Alpha")], new Set(["alpha"])), null);
  assert.equal(corroborate([c("Q1", "Alpha"), c("Q2", "Other")], new Set(["alpha"]))?.id, "Q1");
});
test("input helpers reject bad values", () => {
  assert.equal(date("2026-02-30"), null);
  assert.equal(date("2026-02-28"), "2026-02-28");
  assert.equal(page("-4"), 1);
  assert.equal(like("50%_"), "%50\\%\\_%");
  assert.equal(httpsUrl("javascript:alert(1)"), null);
  assert.equal(uniqueSlug("A", new Set(["a"])), "a-2");
});
test("ICS escapes text and keeps all-day ranges", () => {
  const out = toIcs([{ uid: "1", title: "A, B;\nBEGIN:X", start: "2026-12-31" }], new Date(0));
  assert.match(out, /SUMMARY:A\\, B\\;\\nBEGIN:X\r\n/);
  assert.match(out, /DTEND;VALUE=DATE:20270101/);
});
test("HTTP client retries 429 and gives up on 403", async () => {
  let n = 0;
  const flaky = (async () => (++n < 2 ? new Response("", { status: 429 }) : Response.json({ ok: 1 }))) as typeof fetch;
  assert.deepEqual(await getJson("https://retry.test/", { fetcher: flaky, gapMs: 1 }), { ok: 1 });
  let m = 0;
  await assert.rejects(getJson("https://deny.test/", { gapMs: 1, fetcher: (async () => (m++, new Response("", { status: 403 }))) as typeof fetch }), /HTTP 403/);
  assert.equal(m, 1);
});

test("AC-2503 a source is refreshed after a day, with an hour between tries", async () => {
  const { syncDue } = await import("../src/lib/sync-due.ts");
  const now = Date.parse("2026-12-28T12:00:00Z"), ago = (h: number) => new Date(now - h * 3_600_000);
  const run = (tried: number, ok: number | null) => [{ source: "vrs", last_try: ago(tried), last_ok: ok === null ? null : ago(ok) }];
  assert.equal(syncDue([], now), true);
  assert.equal(syncDue(run(2, 2), now), false);
  assert.equal(syncDue(run(30, 30), now), true);
  assert.equal(syncDue(run(2, 30), now), true);
  assert.equal(syncDue(run(0.5, null), now), false);
  assert.equal(syncDue([...run(30, 30), { source: "x", last_try: ago(0), last_ok: null, busy: true }], now), false);
});
