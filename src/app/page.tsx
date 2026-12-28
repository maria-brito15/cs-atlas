import { relative, today } from "../lib/dates.ts";
import Link from "next/link";
import { sql } from "../lib/db.ts";
import { moves, notableResults, ranking, rankingDates, upcoming, upcomingDetailed } from "../lib/queries.ts";
import { tournaments } from "../lib/tournaments.ts";
import { playerLeaders } from "../lib/insights.ts";
import { Badge, DateTile, Day, Empty, MOVES_NOTE, MatchList, Moves, Panel, Source, Table, TeamLink } from "./components/ui.tsx";
import { Hero, pickFeature, PlayersInForm, TopTeams } from "./components/Hero.tsx";
import { extraPanels } from "./components/HomePanels.tsx";
import { Alerts, Dashboard, Following, MyNext } from "./components/Client.tsx";

export default async function Home() {
  const [dates, next, recent, news, events, transfers, open, leaders, [counts]] = await Promise.all([
    rankingDates("global"),
    upcoming(30).then((r) => r.slice(0, 8)),
    notableResults(10),
    sql`SELECT title, url, published_at FROM news ORDER BY published_at DESC LIMIT 6`,
    tournaments().then((all) => all.filter((t) => t.open > 0).sort((a, b) => (a.tier ?? "z").localeCompare(b.tier ?? "z")).slice(0, 6)),
    moves({ limit: 6 }),
    upcomingDetailed({ days: 30 }),
    playerLeaders(),
    sql`SELECT (SELECT count(*)::int FROM match) matches, (SELECT count(*)::int FROM team) teams, (SELECT count(*)::int FROM player) players`,
  ]);
  const top = dates[0] ? await ranking("global", dates[0], dates[1] ?? null, 10) : [];
  const extra = await extraPanels();
  const feature = pickFeature(open);
  const podium = <div className="podium">{top.slice(0, 3).map((r) => <Link key={r.position} href={`/teams/${r.slug}`}><Badge name={r.name} size="lg" /><div><small>World #{r.position} · {r.points} pts</small><b>{r.name}</b><small>{r.roster.join(", ")}</small></div></Link>)}</div>;
  const panels = [
    { id: "podium", title: "Top 3 teams", wide: true, off: true, node: podium },
    { id: "following", title: "Your feed", wide: true, node: <Panel title="Your feed" more="/following"><Following /><MyNext /><Alerts /></Panel> },
    { id: "mynext", title: "My next matches", off: true, node: <Panel title="My next matches" more="/following"><MyNext /><p className="source">Teams and players you follow.</p></Panel> },
    { id: "upcoming", title: "Live and upcoming", node: <Panel title="Live and upcoming" more="/upcoming"><MatchList rows={next} empty="No match is announced for the next 30 days." /></Panel> },
    { id: "ranking", title: "World ranking table", off: true, node: (
      <Panel title="World ranking" more="/rankings">
        {dates[0] && <p className="source">Published <Day d={dates[0]} inline /></p>}
        {top.length ? <Table head={["#", "Team", "Points"]}>{top.map((r) => <tr key={r.position}><td className="rank">{r.position}</td><td><TeamLink slug={r.slug} name={r.name} /></td><td>{r.points}</td></tr>)}</Table> : <Empty>No ranking imported yet. Run the sync.</Empty>}
      </Panel>) },
    { id: "results", title: "Latest results", node: <Panel title="Latest results" more="/matches"><MatchList rows={recent} empty="No result between two top-50 teams is recorded." /><Source>Matches between teams of the current top 50.</Source></Panel> },
    { id: "moves", title: "Recent roster moves", node: <Panel title="Recent roster moves" more="/transfers"><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source></Panel> },
    { id: "news", title: "Official news", node: (
      <Panel title="Official news" more="/news">
        {news.length ? <ul className="list">{news.map((n) => <li key={n.url}><DateTile d={today(n.published_at)} /><div><a href={n.url} rel="noopener noreferrer">{n.title}</a><small>{relative(today(n.published_at))}</small></div></li>)}</ul> : <Empty>No news imported.</Empty>}
      </Panel>) },
    { id: "events", title: "Current tournaments", off: events.length === 0, node: (
      <Panel title="Current tournaments" more="/events">
        {events.length ? <ul className="list">{events.map((e) => <li key={e.slug}><DateTile d={e.first} /><div><Link href={`/events/${e.slug}`}>{e.name}</Link><small>{e.teams > 0 ? `${e.teams} teams` : "Teams to be decided"} · {e.open} scheduled</small></div></li>)}</ul> : <Empty>No tournament has matches scheduled.</Empty>}
      </Panel>) },
    ...extra,
  ];
  return (
    <>
      <Hero match={feature} result={recent[0]} counts={counts as unknown as { matches: number; teams: number; players: number }} />
      <TopTeams teams={top.slice(0, 8) as unknown as Parameters<typeof TopTeams>[0]["teams"]} asOf={dates[0]} />
      <PlayersInForm players={leaders.slice(0, 5)} />
      <Dashboard panels={panels} />
    </>
  );
}
