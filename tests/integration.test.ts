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
  const failed = await runProviders([
    { ...base, id: "boom", requiredEnv: [], sync: async () => { throw new Error("provider down"); } },
    { ...base, id: "needs-key", requiredEnv: ["PANDASCORE_TOKEN"], sync: async () => assert.fail("must not run") },
    { ...base, id: "fine", requiredEnv: [], sync: async () => ({ items: 1 }) },
  ]);
  const runs = await sql`SELECT source, status FROM sync_run ORDER BY id`;
  assert.deepEqual(runs.map((r) => `${r.source}:${r.status}`), ["boom:failed", "fine:ok"]);
  assert.deepEqual(failed, ["boom"]);
});
test("PandaScore mapping (fixture only, not the live API)", async () => {
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  const m = { id: 5, status: "not_started", begin_at: null, scheduled_at: "2027-01-02T18:00:00Z", winner_id: null,
    opponents: [{ opponent: { id: 1, name: "Alpha Esports" } }, { opponent: { id: 2, name: "Charlie" } }],
    results: [{ team_id: 1, score: 0 }], streams_list: [{ raw_url: "javascript:x", main: true }] };
  assert.equal(await savePandaMatches([m, { ...m, id: 6, opponents: [] }]), 2); // undecided teams are kept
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

test("AC-401/402 every page up to the window is read, and the month is listed in order", async () => {
  const { fetchUpcoming, savePandaMatches } = await import("../src/ingest/pandascore.ts");
  const now = Date.now(), at = (days: number) => new Date(now + days * 86_400_000).toISOString();
  const make = (id: number, days: number) => ({ id, status: "not_started", begin_at: at(days), scheduled_at: null, winner_id: null, results: [],
    opponents: [{ opponent: { id: 1, name: "Alpha" } }, { opponent: { id: 2, name: "Charlie" } }] });
  const pages = [Array.from({ length: 100 }, (_, i) => make(100 + i, 1 + i / 20)), [make(300, 20), make(301, 45)]];
  let asked = 0;
  const found = await fetchUpcoming(async (p) => (asked++, pages[p - 1] ?? []), now);
  assert.equal(asked, 2);
  assert.equal(found.length, 101);
  await savePandaMatches(found);
  const { upcoming } = await import("../src/lib/queries.ts");
  const rows = (await upcoming(30)) as unknown as (Awaited<ReturnType<typeof upcoming>>[number] & { dedup_key: string })[];
  const extra = rows.filter((r) => !(Number(r.dedup_key.split(":")[1]) >= 100 && Number(r.dedup_key.split(":")[1]) <= 301));
  assert.equal(rows.length - extra.length, 101);
  assert.ok(rows.every((r, i) => i === 0 || rows[i - 1].starts_at! <= r.starts_at!));
});

test("undecided teams are stored; a result known to both sources is kept once", async () => {
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  const { mergeSources } = await import("../src/ingest/derive.ts");
  const base = { begin_at: "2025-12-20T15:00:00Z", scheduled_at: null, opponents: [] as { opponent: { id: number; name: string } }[], results: [] as { team_id: number; score: number }[] };
  assert.equal(await savePandaMatches([{ ...base, id: 900, status: "not_started", winner_id: null }]), 1);
  const played = { ...base, id: 901, status: "finished", winner_id: 1,
    opponents: [{ opponent: { id: 2, name: "Bravo Reborn" } }, { opponent: { id: 1, name: "Alpha" } }], results: [{ team_id: 1, score: 2 }, { team_id: 2, score: 0 }] };
  await savePandaMatches([played]);
  assert.equal(await mergeSources(), 1);
  await savePandaMatches([played]); // the next sync brings it again
  assert.equal(await mergeSources(), 1);
  const [{ n }] = await sql`SELECT count(*)::int n FROM match WHERE played_on = '2025-12-20'  AND winner IS NOT NULL`;
  assert.equal(n, 1);
  const [row] = await sql`SELECT m.score_a, m.score_b, m.winner = m.team_a a_won FROM match m WHERE origin = 'vrs' AND played_on = '2025-12-20'`;
  assert.deepEqual([row.score_a, row.score_b].sort(), [0, 2]);
  assert.equal(row.a_won, row.score_a === 2);
});

test("AC-501/503/504 cards carry rankings, stages and bracket paths", async () => {
  const { savePandaMatches, saveStage, saveStageDetail } = await import("../src/ingest/pandascore.ts");
  const { upcomingDetailed } = await import("../src/lib/queries.ts");
  const soon = new Date(Date.now() + 86_400_000).toISOString();
  const stage = { id: 70, serie_id: 7, name: "Playoffs", tier: "a", has_bracket: true, begin_at: soon };
  await savePandaMatches([{ id: 700, status: "not_started", begin_at: soon, scheduled_at: null, winner_id: null, results: [], name: "Upper Bracket Final: Alpha vs Delta",
    number_of_games: 3, tournament: stage, league: { name: "Cup" }, opponents: [{ opponent: { id: 1, name: "Alpha" } }, { opponent: { id: 4, name: "Delta" } }] }]);
  await saveStage({ ...stage, id: 69, name: "Group A", begin_at: "2026-01-01T00:00:00Z" }, "Cup", null);
  await saveStageDetail(70, [{ id: 701, name: "Grand Final: TBD vs TBD", previous_matches: [{ type: "winner", match_id: 700 }] }], []);
  const card = (await upcomingDetailed({ days: 30 })).find((m) => m.label?.startsWith("Upper Bracket Final"))!;
  assert.deepEqual([card.rankA, card.rankB], [1, null]);
  assert.deepEqual(card.stages.map((s) => s.name), ["Group A", "Playoffs"]);
  assert.equal(card.winnerNext?.label, "Grand Final: TBD vs TBD");
  assert.equal(card.loserNext, null);
});

test("AC-602 only web broadcast links are kept, Portuguese before other languages", async () => {
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  await savePandaMatches([{ id: 800, status: "running", begin_at: new Date().toISOString(), scheduled_at: null, winner_id: null, results: [], opponents: [],
    streams_list: [{ raw_url: "javascript:x", main: true }, { raw_url: "https://a.test/en", main: false, language: "en" }, { raw_url: "https://a.test/pt", main: false, language: "pt" }] }]);
  const [m] = await sql`SELECT streams FROM match WHERE dedup_key = 'pandascore:800'`;
  assert.deepEqual(m.streams.map((s: { url: string }) => s.url), ["https://a.test/pt", "https://a.test/en"]);
});

test("AC-702/703 suggestions rank prefixes first; ambiguous names get no logo", async () => {
  const { saveLogos } = await import("../src/ingest/pandascore.ts");
  const { suggest } = await import("../src/lib/queries.ts");
  const logo = "https://cdn-api.pandascore.co/images/team/image/1/a.png";
  await saveLogos([{ name: "Alpha", image_url: logo }, { name: "Delta", image_url: logo }, { name: "Delta", image_url: logo }, { name: "Charlie", image_url: "https://evil.test/x.png" }]);
  const rows = await sql`SELECT name, logo_url FROM team WHERE name IN ('Alpha', 'Delta', 'Charlie') ORDER BY name`;
  assert.deepEqual(rows.map((r) => [r.name, r.logo_url]), [["Alpha", logo], ["Charlie", null], ["Delta", null]]);
  const hits = await suggest("team", "a");
  assert.equal(hits[0].name, "Alpha");
  assert.equal((await suggest("team", "%")).length, 0);
});

test("AC-803 list filters combine", async () => {
  const { teams, players, matches, moves } = await import("../src/lib/queries.ts");
  assert.ok((await teams("", 1, { ranked: true })).every((t) => t.position !== null));
  assert.equal((await teams("Alpha", 1, { country: "Nowhere" })).length, 0);
  assert.equal((await players("", 1, { since: "2999-01-01" })).length, 0);
  assert.equal((await matches({ event: "no such event" })).length, 0);
  assert.equal((await moves({ from: "2999-01-01" })).length, 0);
});

test("AC-901/902 followed matches are emailed once, only when configured, and retried after a failure", async () => {
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  const { notify } = await import("../src/ingest/notify.ts");
  await savePandaMatches([{ id: 950, status: "not_started", begin_at: new Date(Date.now() + 3_600_000).toISOString(), scheduled_at: null, winner_id: null, results: [],
    opponents: [{ opponent: { id: 1, name: "Alpha" } }, { opponent: { id: 3, name: "Charlie" } }] }]);
  const env = { SMTP_HOST: "h", SMTP_USER: "u@example.test", SMTP_PASS: "p", ALERT_EMAIL_TO: "me@example.test", ALERT_TEAMS: "alpha" };
  const out: { text: string }[] = [];
  const send = async (m: { text: string }) => void out.push(m);
  assert.equal(await notify({}, send), 0);
  await assert.rejects(notify(env, async () => { throw new Error("down"); }));
  assert.ok((await notify(env, send)) >= 1);
  assert.match(out[0].text, /Alpha vs Charlie/);
  assert.equal(await notify(env, send), 0);
  assert.equal(out.length, 1);
});

test("AC-1002 a timeline is in date order and covers coming and past matches", async () => {
  const { profile } = await import("../src/lib/timeline.ts");
  const t = (await profile("team", "alpha"))!;
  assert.ok(t.items.some((i) => i.type === "next") && t.items.some((i) => i.type === "win" || i.type === "loss"));
  assert.deepEqual(t.items.map((i) => i.date), [...t.items.map((i) => i.date)].sort().reverse());
  assert.equal(await profile("player", "no-such"), null);
});

test("AC-1101/1102 map winners and bracket rounds are stored", async () => {
  const { savePandaMatches, saveStageDetail } = await import("../src/ingest/pandascore.ts");
  const opponents = [{ opponent: { id: 1, name: "Alpha" } }, { opponent: { id: 3, name: "Charlie" } }];
  await savePandaMatches([{ id: 960, status: "finished", begin_at: "2024-01-05T10:00:00Z", scheduled_at: null, winner_id: 1, results: [], opponents,
    games: [{ position: 2, finished: true, winner: { id: 3 } }, { position: 1, finished: true, winner: { id: 1 } }, { position: 3, finished: false }] }]);
  const [m] = await sql`SELECT games, team_a, team_b FROM match WHERE dedup_key = 'pandascore:960'`;
  assert.deepEqual(m.games.map((g: { n: number; winner: number }) => [g.n, g.winner]), [[1, m.team_a], [2, m.team_b]]);
  await saveStageDetail(71, [{ id: 1, name: "Upper Bracket Semifinal: A vs B", opponents, winner_id: 1, status: "finished" },
    { id: 2, name: "Upper Bracket Final: TBD vs TBD", previous_matches: [{ type: "winner", match_id: 1 }] }], []);
  const rows = await sql`SELECT depth, a_name, winner_side FROM bracket_match WHERE stage_id = 71 ORDER BY ps_id`;
  assert.deepEqual(rows.map((r) => [r.depth, r.a_name, r.winner_side]), [[0, "Alpha", "a"], [1, null, null]]);
});

test("AC-1201/1203 Wikipedia scores are parsed, oriented and refused when the winner disagrees", async () => {
  const { parseArticle, attach } = await import("../src/ingest/majors.ts");
  const { savePandaMatches } = await import("../src/ingest/pandascore.ts");
  await savePandaMatches([{ id: 970, status: "finished", begin_at: "2023-03-02T10:00:00Z", scheduled_at: null, winner_id: 1, results: [],
    opponents: [{ opponent: { id: 1, name: "Alpha" } }, { opponent: { id: 3, name: "Charlie" } }] }]);
  const text = (x: number, y: number) => `{{Esports match\n| date = March 2 | year = 2023\n| team1 = [[X|Charlie]] | team1score = 0\n| team2 = Alpha | team2score = 1\n| map1 = Nuke | map1team1score = ${x} | map1team2score = ${y}\n}}`;
  assert.equal(await attach(parseArticle(text(13, 7)), "u"), 0); // says Charlie won, the record says Alpha
  assert.equal(await attach(parseArticle(text(7, 13)), "u"), 1);
  const [m] = await sql`SELECT m.map_scores, a.name a FROM match m JOIN team a ON a.id = m.team_a WHERE dedup_key = 'pandascore:970'`;
  assert.deepEqual(m.map_scores, [{ map: "Nuke", ...(m.a === "Alpha" ? { a: 13, b: 7 } : { a: 7, b: 13 }) }]);
  const bracket = parseArticle("{{8TeamBracket\n| RD3-team1 = [[A|Spirit]]\n| RD3-score1-1= 13\n| RD3-score1-2= —\n| RD3-team2 = G2\n| RD3-score2-1= 9\n}}");
  assert.deepEqual(bracket.series, [{ a: "Spirit", b: "G2", date: null, maps: [{ map: null, a: 13, b: 9 }] }]);
});

test("AC-1302 every home figure query runs", async () => {
  const h = await import("../src/lib/home.ts");
  await Promise.all([h.upsets(), h.streaks(), h.busiestWinners(), h.mapPicks(), h.thisDay(), h.recentBrackets(), h.spotlight()]);
});

test("AC-1402 feedback is validated and stored; bots are dropped", async () => {
  const { saveFeedback } = await import("../src/lib/feedback.ts");
  const f = { kind: "nonsense", message: "Please add dark roast maps", contact: "", website: "" };
  assert.equal(await saveFeedback({ ...f, message: "short" }), "short");
  assert.equal(await saveFeedback({ ...f, website: "http://spam" }), "sent");
  assert.equal(await saveFeedback(f), "sent");
  const rows = await sql`SELECT kind, contact FROM feedback`;
  assert.deepEqual(rows.map((r) => [r.kind, r.contact]), [["other", null]]);
});

test("AC-1902 Major record and splits are counted from stored lineups", async () => {
  const { splits, majorRuns, mvpAwards } = await import("../src/lib/insights.ts");
  const [a] = await sql`INSERT INTO team (slug, name, name_key, origin) VALUES ('t-x', 'Xray', 'xray', 't') RETURNING id`;
  const [b] = await sql`INSERT INTO team (slug, name, name_key, origin) VALUES ('t-y', 'Yankee', 'yankee', 't') RETURNING id`;
  const [p] = await sql`INSERT INTO player (slug, nickname, nick_key, origin) VALUES ('p-x', 'Xavi', 'xavi', 't') RETURNING id`;
  const source = "https://en.wikipedia.org/wiki/Test_Major_2030";
  for (const [i, winner, lan] of [[1, a.id, true], [2, b.id, false]] as const) {
    const [m] = await sql`INSERT INTO match (dedup_key, played_on, status, team_a, team_b, winner, lan, origin, map_source, verified_at)
      VALUES (${"ins" + i}, ${`2026-01-0${i}`}, 'finished', ${a.id}, ${b.id}, ${winner}, ${lan}, 't', ${source}, now()) RETURNING id`;
    await sql`INSERT INTO match_player (match_id, player_id, team_id) VALUES (${m.id}, ${p.id}, ${a.id})`;
  }
  await sql`INSERT INTO champion (series, game, year, event, winner, runner_up, ord, article, mvp, source_url)
    VALUES ('Major', 'CS2', 2030, 'Test 2030', 'Team Xray', 'Yankee', 999, 'Test Major 2030', 'A "Xavi" B', 'x')`;
  const s = await splits({ player: p.id }, "all");
  assert.deepEqual(s.context.slice(0, 3).map((c) => [c.label, c.played, c.won]), [["All matches", 2, 1], ["On LAN", 1, 1], ["Online", 1, 0]]);
  assert.deepEqual(s.months.map((m) => [m.month, m.won]), [["2026-01", 1]]);
  const [run] = await majorRuns({ player: p.id });
  assert.deepEqual([run.finish, run.played, run.won, run.team], ["Champion", 2, 1, "Xray"]);
  assert.equal((await majorRuns({ team: b.id }))[0].finish, "Runner-up");
  assert.equal((await mvpAwards("xavi")).length, 1);
});
