import { test } from "node:test";
import assert from "node:assert/strict";
import { findMoves, orgFor } from "../src/ingest/derive.ts";
import { arrange, newAlerts, type Update } from "../src/lib/prefs.ts";
import { basicAuthOk } from "../src/lib/auth.ts";

const apps = (spec: [number, number][]) => { let d = 0; return spec.flatMap(([team, n]) => Array.from({ length: n }, () => ({ team, date: `2026-01-${String(++d).padStart(2, "0")}` }))); };

test("AC-102 a move needs two real stints; stand-ins and renames are not moves", () => {
  const never = () => false;
  assert.deepEqual(findMoves(apps([[1, 3], [2, 3]]), never), [{ from: 1, to: 2, lastAtFrom: "2026-01-03", firstAtTo: "2026-01-04" }]);
  assert.deepEqual(findMoves(apps([[1, 3], [9, 2], [1, 3]]), never), []);
  assert.deepEqual(findMoves(apps([[1, 3], [2, 3]]), () => true), []);
});
test("AC-101 squads attach to organizations by exact name or squad suffix only", () => {
  const orgs = new Map([["mouz", 1]]);
  assert.equal(orgFor("MOUZ", orgs)?.how, "same-name");
  assert.equal(orgFor("MOUZ NXT", orgs)?.how, "name-pattern");
  assert.equal(orgFor("MOUZ fans", orgs), null);
});
test("AC-104 alerts fire once, and not for what existed at opt-in", () => {
  const r: Update = { id: 1, status: "finished", played_on: "2026-01-01", a: "A", b: "B", winner: "A" };
  const first = newAlerts([r], null);
  assert.deepEqual(first.fresh, []);
  const second = newAlerts([{ ...r, id: 2 }, r], first.next);
  assert.deepEqual(second.fresh.map((x) => x.id), [2]);
  assert.deepEqual(newAlerts([{ ...r, id: 2 }, r], second.next).fresh, []);
});
test("AC-105 layout preferences survive unknown and new panels", () => {
  assert.deepEqual(arrange(["a", "b"], [{ id: "b", hidden: true }, { id: "gone" }, { id: "b" }]), [{ id: "b", hidden: true }, { id: "a", hidden: false }]);
});
test("AC-106 admin token check", () => {
  const h = (s: string) => `Basic ${Buffer.from(s).toString("base64")}`;
  assert.equal(basicAuthOk(h("x:secret-token-123"), "secret-token-123"), true);
  assert.equal(basicAuthOk(h("x:nope"), "secret-token-123"), false);
  assert.equal(basicAuthOk(null, "secret-token-123"), false);
});

test("AC-201 dates carry weekday and distance from today", async () => {
  const { relative, parts, daysBetween } = await import("../src/lib/dates.ts");
  assert.equal(relative("2026-12-26", "2026-12-26"), "today");
  assert.equal(relative("2026-12-27", "2026-12-26"), "tomorrow");
  assert.equal(relative("2026-12-25", "2026-12-26"), "yesterday");
  assert.equal(relative("2027-01-05", "2026-12-26"), "in 10 days");
  assert.equal(relative("2026-12-07", "2026-12-26"), "19 days ago");
  assert.equal(parts("2026-12-26").weekday, "Sat");
  assert.equal(daysBetween("2026-02-28", "2026-03-01"), 1);
});
test("badges and flags never guess", async () => {
  const { badge, flag } = await import("../src/lib/identity.ts");
  assert.equal(badge("Natus Vincere").initials, "NV");
  assert.equal(badge("Team Spirit").initials, "SP");
  assert.equal(flag("Brazil"), "🇧🇷");
  assert.equal(flag("Germany"), "🇩🇪"); // not the retired East German code
  assert.equal(flag("Atlantis"), "");
});
test("AC-301 the limit is per client and resets", async () => {
  const { createLimiter, clientKey } = await import("../src/lib/rate-limit.ts");
  const hit = createLimiter(2, 1000);
  assert.deepEqual([hit("a", 0), hit("a", 1), hit("a", 2), hit("b", 3)], [0, 0, 1, 0]);
  assert.equal(hit("a", 1000), 0);
  assert.equal(clientKey("6.6.6.6, 10.0.0.1"), "10.0.0.1");
});
