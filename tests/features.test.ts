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

test("AC-502/503 importance and stakes say only what the data supports", async () => {
  const { importance, outcomes, length } = await import("../src/lib/stakes.ts");
  assert.equal(importance("PGL", "Major Antwerp 2027", "Playoffs", "s").label, "MAJOR");
  assert.equal(importance("BLAST", "Major Qualifier", "Group A", "a").label, "Road to a Major");
  assert.equal(importance("Major League", null, "Playoffs", "d").label, "Small event"); // a name alone is not a Major
  assert.equal(length(3), "Best of 3: first to win 2 maps");
  const base = { league: "Cup", stage: "Playoffs", label: "Upper Bracket Final: A vs B", hasBracket: true, bracketKnown: true, winner: { label: "Grand Final: TBD vs TBD", at: null }, loser: { label: "Lower Bracket Final: TBD vs TBD", at: null } };
  assert.equal(outcomes(base)!.win.text, "Goes to the Grand Final");
  assert.equal(outcomes(base)!.lose.text, "Drops to the Lower Bracket Final");
  const final = outcomes({ ...base, label: "Grand Final: A vs B", winner: null, loser: null })!;
  assert.deepEqual([final.win.text, final.win.certain, final.lose.text], ["Wins Cup", true, "Finishes second"]);
  assert.equal(outcomes({ ...base, winner: null, loser: null })!.lose.certain, false);
  assert.equal(outcomes({ ...base, bracketKnown: false }), null);
  assert.equal(outcomes({ ...base, hasBracket: false }), null);
});

test("AC-601 a match past its start is not called live", async () => {
  const { phase } = await import("../src/lib/stakes.ts");
  const now = new Date("2026-12-26T12:00:00Z"), before = new Date("2026-12-26T11:00:00Z"), after = new Date("2026-12-26T13:00:00Z");
  assert.deepEqual([phase("scheduled", before, now), phase("running", before, now), phase("scheduled", after, now), phase("finished", before, now)], ["due", "live", "next", "played"]);
});
test("AC-603/604 the model learns, is tested only on unseen matches and stays quiet on thin data", async () => {
  const { replay, estimate } = await import("../src/lib/model.ts");
  const matches = Array.from({ length: 40 }, (_, i) => ({ date: `2026-${i < 20 ? "01" : "02"}-01`, a: [1], b: [2], aWon: true, rankA: 2, rankB: 1 }));
  const r = replay(matches, 32, "2026-02-01");
  assert.ok(r.rating.get(1)! > r.rating.get(2)!);
  assert.deepEqual([r.test.matches, r.test.accuracy, r.test.rankAccuracy], [20, 1, 0]);
  const side = (rating: number, games: number) => ({ name: "x", rating, games, lastPlayed: "2026-12-01", form: [true] });
  assert.equal(estimate(side(1600, 5), side(1500, 50), { a: 0, b: 0 }, "2026-12-26"), null);
  const e = estimate({ ...side(1700, 50), name: "A" }, { ...side(1500, 50), name: "B" }, { a: 2, b: 1 }, "2026-12-26")!;
  assert.ok(e.chanceA > 0.7 && e.confidence === "high");
  assert.match(e.reasons.join(" "), /A rates 200 points higher.*A 2, B 1/);
  assert.equal(estimate(side(1700, 50), side(1500, 50), { a: 0, b: 0 }, "2027-06-01")!.confidence, "low");
});

test("AC-705/706 links are validated and summaries state only our records", async () => {
  const { links } = await import("../src/ingest/wikipedia.ts");
  const { teamSummary, playerSummary } = await import("../src/lib/summary.ts");
  assert.deepEqual(links({ site: "javascript:x", steam: "76561197960690195", x: "bad handle", twitch: "gafallen" }).map((l) => l.url),
    ["https://steamcommunity.com/profiles/76561197960690195", "https://www.twitch.tv/gafallen"]);
  assert.match(teamSummary({ name: "A", played: 4, won: 3, lanWon: 1, rank: null, lineup: ["x", "y"] }), /won 3 of 4 .*75%.*not in Valve.*x and y/);
  assert.match(playerSummary({ name: "p", played: 0, won: 0, teams: [], latest: null }), /no recorded match/);
});

test("AC-1201 article dates share month and year", async () => {
  const { articleDates } = await import("../src/ingest/majors.ts");
  assert.deepEqual(articleDates("|start_date=March 17\n|end_date=31, 2024\n"), { from: "2024-03-17", to: "2024-03-31" });
  assert.deepEqual(articleDates("|start_date=November 30\n|end_date=December 15, 2024\n"), { from: "2024-11-30", to: "2024-12-15" });
  assert.deepEqual(articleDates("no dates"), { from: null, to: null });
});

test("AC-1301 optional panels stay off until chosen, and a choice is kept", () => {
  assert.deepEqual(arrange(["a", "b"], [], ["b"]), [{ id: "a", hidden: false }, { id: "b", hidden: true }]);
  assert.deepEqual(arrange(["a", "b"], [{ id: "b", hidden: false, wide: true }], ["b"])[0], { id: "b", hidden: false, wide: true });
});

test("AC-1502 champion tables and the map pool are read from the article layout", async () => {
  const { parseMajors, parseEswc, parseActiveDuty } = await import("../src/ingest/history.ts");
  const majors = parseMajors('x\n|-\n! scope="row" | [[A|Cologne 2014]]\n| ESL\n| {{dts|August 14}}–17, 2014\n| [[Ninjas in Pyjamas]]\n| {{align|center|2–1}}\n| [[Fnatic]]\n| ref\n|-\n! scope="row" | Next\n| {{dts|May 1}}, 2027\n| TBD\n|\n|');
  assert.deepEqual(majors, [{ series: "Major", game: "CS:GO", year: 2014, event: "Cologne 2014", winner: "Ninjas in Pyjamas", runner_up: "Fnatic", result: "2–1", article: "A", winner_page: "Ninjas in Pyjamas" }]);
  const { parseMvp } = await import("../src/ingest/history.ts");
  assert.deepEqual(parseMvp('|mvp = [[kennyS|Kenny "kennyS" Schrub]]<ref>x</ref>'), { name: 'Kenny "kennyS" Schrub', page: "kennyS" });
  assert.equal(parseMvp('|mvp = {{Proper name|Jarosław "pashaBiceps" J}}')!.name, 'Jarosław "pashaBiceps" J');
  assert.equal(parseMvp("no field"), null);
  const eswc = parseEswc("===2004===\n|-\n| '''''Counter-Strike'''''<ref>x</ref>\n|| {{flagicon|DEN}} [[The Titans]] || {{flagicon|SWE}} other\n|-\n| '''''Counter-Strike'' Female'''\n|| {{flagicon|GER}} [[SK Gaming]]");
  assert.deepEqual(eswc.map((e) => [e.year, e.game, e.winner]), [[2004, "CS 1.6", "The Titans"]]);
  assert.equal(parseActiveDuty("As of July 2026, the seven Active Duty maps in ''Counter-Strike 2'' are Ancient, [[Dust II]] and [[Nuke (Counter-Strike)|Nuke]]."), "July 2026|Ancient,Dust II,Nuke");
});

test("AC-1901 photos need nickname plus team or real name, and a single candidate", async () => {
  const { matchPhotos } = await import("../src/ingest/photos.ts");
  const url = (n: number) => `https://cdn-api.pandascore.co/images/player/image/${n}.png`;
  const source = [
    { name: "Ace", image_url: url(1), current_team: { name: "FURIA" } },
    { name: "Ace", image_url: url(2), current_team: { name: "Other" } },
    { name: "Bee", image_url: url(3), first_name: "João", last_name: "Silva" },
    { name: "Cee", image_url: "https://example.com/x.png", current_team: { name: "FURIA" } },
  ];
  assert.deepEqual(matchPhotos(source, [
    { id: 1, nickname: "ace", real_name: null, team: "FURIA" },
    { id: 2, nickname: "Bee", real_name: "Joao Silva", team: null },
    { id: 3, nickname: "Cee", real_name: null, team: "FURIA" },
    { id: 4, nickname: "Ace", real_name: null, team: null },
  ]), [{ id: 1, url: url(1) }, { id: 2, url: url(3) }]);
});

test("AC-2001 winning rosters are read from either article format", async () => {
  const { parseRoster } = await import("../src/ingest/history.ts");
  const old = "== Final standings ==\n|-\n|style=\"background:gold;\"| 1st\n|style=\"background:gold;\"| {{usd}}500,000\n|style=\"background:gold;\"|  [[FalleN]],  {{Proper name|fer}},  {{Proper name|[[coldzera]]}},  fnx,  TACO\n|style=\"background:gold;\"| zews\n|-\n|2nd";
  assert.deepEqual(parseRoster(old, "Luminosity Gaming"), ["FalleN", "fer", "coldzera", "fnx", "TACO"]);
  const recent = "|-\n|[[Furia Esports|'''FURIA Esports''']]\n|\n* [[Gabriel \"FalleN\" Toledo]]\n* Kaike \"KSCERATO\" Cerato\n* Yuri \"yuurih\" Santos\n* {{strikethrough|A \"gone\" B}}\n|Sid \"sidde\" Macedo\n|-\n== Final standings ==\n|-\n| style=\"background:gold;\" |1st\n|{{usd|500,000}}\n|[[FURIA Esports]]\n|-";
  assert.deepEqual(parseRoster(recent, "FURIA"), ["FalleN", "KSCERATO", "yuurih"]);
});
