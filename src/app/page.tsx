import { relative, today } from "../lib/dates.ts";
import Link from "next/link";
import { sql } from "../lib/db.ts";
import { matches, moves, ranking, rankingDates, upcoming, upcomingDetailed } from "../lib/queries.ts";
import { Badge, DateTile, Day, Empty, MOVES_NOTE, MatchList, Moves, Panel, Source, Table, TeamLink } from "./components/ui.tsx";
import { Hero, PickTeam } from "./components/Hero.tsx";
import { importanceOf } from "./components/MatchCard.tsx";
import { extraPanels } from "./components/HomePanels.tsx";
import { Alerts, Dashboard, Following, MyNext } from "./components/Client.tsx";

export default async function Home() {
  const [dates, next, recent, news, events, transfers] = await Promise.all([
    rankingDates("global"),
    upcoming(30).then((r) => r.slice(0, 8)),
    matches({ limit: 15 }),
    sql`SELECT title, url, published_at FROM news ORDER BY published_at DESC LIMIT 6`,
    sql`SELECT slug, name, starts_on FROM event WHERE starts_on >= current_date ORDER BY starts_on LIMIT 6`,
    moves({ limit: 8 }),
  ]);
  const top = dates[0] ? await ranking("global", dates[0], dates[1] ?? null, 10) : [];
  const extra = await extraPanels();
  // live first, then the most important, then the soonest
  const feature = (await upcomingDetailed({ days: 30 })).sort((a, b) => Number(b.status === "running") - Number(a.status === "running") || importanceOf(b).level - importanceOf(a).level || a.starts_at!.getTime() - b.starts_at!.getTime())[0];
  const podium = <div className="podium">{top.slice(0, 3).map((r) => <Link key={r.position} href={`/teams/${r.slug}`}><Badge name={r.name} size="lg" /><div><small>World #{r.position} · {r.points} pts</small><b>{r.name}</b><small>{r.roster.join(", ")}</small></div></Link>)}</div>;
  const panels = [
    { id: "podium", title: "Top 3 teams", wide: true, node: podium },
    { id: "mynext", title: "My next matches", node: <Panel title="My next matches" more="/following"><MyNext /></Panel> },
    { id: "following", title: "Following", node: <Panel title="Following"><Following /><Alerts /></Panel> },
    { id: "upcoming", title: "Live and upcoming", node: <Panel title="Live and upcoming" more="/upcoming"><MatchList rows={next} empty="No match is announced for the next 30 days." /></Panel> },
    { id: "ranking", title: "World ranking", node: (
      <Panel title="World ranking" more="/rankings">
        {dates[0] && <p className="source">Published <Day d={dates[0]} inline /></p>}
        {top.length ? <Table head={["#", "Team", "Points"]}>{top.map((r) => <tr key={r.position}><td className="rank">{r.position}</td><td><TeamLink slug={r.slug} name={r.name} /></td><td>{r.points}</td></tr>)}</Table> : <Empty>No ranking imported yet. Run the sync.</Empty>}
      </Panel>) },
    { id: "results", title: "Latest recorded results", node: <Panel title="Latest recorded results" more="/matches"><MatchList rows={recent} /></Panel> },
    { id: "moves", title: "Recent roster moves", node: <Panel title="Recent roster moves" more="/transfers"><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source></Panel> },
    { id: "news", title: "Official news", node: (
      <Panel title="Official news" more="/news">
        {news.length ? <ul className="list">{news.map((n) => <li key={n.url}><DateTile d={today(n.published_at)} /><div><a href={n.url} rel="noopener noreferrer">{n.title}</a><small>{relative(today(n.published_at))}</small></div></li>)}</ul> : <Empty>No news imported.</Empty>}
      </Panel>) },
    { id: "events", title: "Upcoming events", node: (
      <Panel title="Upcoming events" more="/events">
        {events.length ? <ul className="list">{events.map((e) => <li key={e.slug}><DateTile d={e.starts_on} /><div><Link href={`/events/${e.slug}`}>{e.name}</Link><small>{relative(e.starts_on)}</small></div></li>)}</ul> : <Empty>No future-dated events in the connected sources.</Empty>}
      </Panel>) },
    ...extra,
  ];
  return (
    <>
      <Hero match={feature} />
      <PickTeam teams={top.slice(0, 8) as unknown as { slug: string; name: string; position: number }[]} />
      <Dashboard panels={panels} />
    </>
  );
}
