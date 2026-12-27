// Runs against a started server with imported data: BASE=http://localhost:3100 pnpm test:e2e
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE ?? "http://localhost:3100";
const get = async (path: string) => { const r = await fetch(BASE + path); return { status: r.status, text: (await r.text()).replaceAll("<!-- -->", ""), headers: r.headers }; };

const pages: [string, RegExp][] = [
  ["/upcoming", /PandaScore/], ["/players/kscerato", /More on other sites[\s\S]*liquipedia\.net/], ["/cs2", /Game modes/], ["/history", /Major champions/], ["/", /World ranking[\s\S]*(today|yesterday|days ago)/], ["/live", /Live now/], ["/matches", /href="\/matches\/\d+"/],
  ["/matches?team=furia&from=2026-11-01", /href="\/teams\/furia"/], ["/teams", /href="\/teams\/furia"/], ["/teams/furia", /World ranking history[\s\S]*<polyline/],
  ["/players", /href="\/players\//], ["/players/kscerato", /Teams observed[\s\S]*href="\/teams\/furia"/], ["/events", /href="\/events\//],
  ["/rankings?region=americas", /FURIA/], ["/compare?a=furia&b=vitality", /Head to head: \d+ – \d+/], ["/compare?type=player&a=kscerato&b=zywoo", /As opponents: \d+/],
  ["/search?q=furia", /href="\/teams\/furia"/], ["/news", /store\.steampowered\.com|steamstore|steamcommunity/], ["/calendar", /Export \.ics/], ["/coverage", /awaiting credentials[\s\S]*|working/],
];
for (const [path, expected] of pages)
  test(`AC-007 ${path}`, async () => { const r = await get(path); assert.equal(r.status, 200); assert.match(r.text, expected); });

test("detail pages for a match and an event", async () => {
  for (const [list, re] of [["/matches", /href="(\/matches\/\d+)"/], ["/events", /href="(\/events\/[^"]+)"/]] as const) {
    const href = re.exec((await get(list)).text)![1];
    assert.equal((await get(href)).status, 200, href);
  }
});
test("AC-008 unknown entities are 404", async () => {
  for (const p of ["/teams/nope-nope", "/players/nope-nope", "/events/nope-nope", "/matches/999999999", "/matches/1%20OR%201=1", "/matches/99999999999999999999"])
    assert.equal((await get(p)).status, 404, p);
});
test("AC-008 hostile input neither errors nor is reflected as markup", async () => {
  for (const p of ["/search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E", "/matches?team=%27%3B%20DROP%20TABLE%20match%3B--&page=-1", "/teams?q=%00%25_&page=99999999",
    "/matches?from=2026-13-45", "/rankings?region=../../etc&date=x", "/compare?type=x&a=%00&b=%00", "/events?q=a&q=b", "/calendar?from=zzz"]) {
    const r = await get(p);
    assert.equal(r.status, 200, p);
    assert.doesNotMatch(r.text, /<script>alert\(1\)/);
  }
});
test("security headers and calendar export", async () => {
  const r = await get("/calendar.ics");
  assert.match(r.headers.get("content-type")!, /text\/calendar/);
  assert.match(r.text, /^BEGIN:VCALENDAR/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
});

test("AC-101/102/103 organizations, moves and awards", async () => {
  const org = await get("/organizations/furia");
  assert.equal(org.status, 200);
  assert.match(org.text, /same name|squad naming/);
  assert.match((await get("/transfers")).text, /href="\/players\/[\s\S]*not official transfer announcements/);
  assert.match((await get("/players/zywoo")).text, /<h2><span>Awards/);
  assert.equal((await get("/organizations/nope-nope")).status, 404);
});
test("AC-104 updates API returns followed matches and ignores bad input", async () => {
  const r = await get("/api/updates?team=furia");
  assert.ok(JSON.parse(r.text).length > 0);
  assert.deepEqual(JSON.parse((await get("/api/updates?team=%27%20OR%201%3D1&player=%00")).text), []);
});
test("AC-106 admin is closed", async () => {
  const r = await get("/admin");
  assert.equal(r.status, process.env.ADMIN_TOKEN ? 401 : 404);
  assert.doesNotMatch(r.text, /Sync runs/);
});
test("AC-301/302 rate limit answers 429 for one client only; health is terse", async () => {
  const hit = (ip: string) => fetch(`${BASE}/api/updates`, { headers: { "x-forwarded-for": ip } });
  let last = await hit("203.0.113.9");
  for (let i = 0; i < 700 && last.status === 200; i++) last = await hit("203.0.113.9");
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get("retry-after")) > 0);
  assert.equal((await hit("203.0.113.10")).status, 200);
  const h = JSON.parse((await get("/api/health")).text);
  assert.equal(h.ok, true);
  assert.ok(h.secondsSinceSync.vrs >= 0);
});
