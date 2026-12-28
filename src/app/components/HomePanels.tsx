import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { powerRanking, upcomingDetailed } from "../../lib/queries.ts";
import { busiestWinners, mapPicks, recentBrackets, spotlight, streaks, thisDay, upsets } from "../../lib/home.ts";
import { today } from "../../lib/dates.ts";
import { Day, Empty, Panel, Source, Table, TeamLink } from "./ui.tsx";
import { importanceOf, MatchCard } from "./MatchCard.tsx";

const TIPS: [string, string][] = [
  ["Best of 3", "The first team to win two maps wins the match."],
  ["Upper and lower bracket", "Lose once and you drop to the lower bracket. Lose again and you are out."],
  ["Major", "The biggest tournament in the game, sponsored by Valve."],
  ["LAN", "Played in person, usually a tougher test than online."],
  ["Pistol round", "The first round of each half. Both teams start with little money, and winning it often decides the next rounds too."],
  ["Eco round", "A team saves money by buying little, to afford better weapons later."],
  ["Clutch", "One player winning a round alone against several opponents."],
];

/** Optional home panels. `off` ones are hidden until the visitor adds them. */
export async function extraPanels() {
  const [open, upset, streak, wins, maps, history, brackets, player, power] = await Promise.all([
    upcomingDetailed({ days: 30 }), upsets(), streaks(), busiestWinners(), mapPicks(), thisDay(), recentBrackets(), spotlight(), powerRanking(),
  ]);
  const todays = open.filter((m) => m.starts_at && today(m.starts_at) === today());
  const biggest = [...open].filter((m) => m.status !== "running").sort((a, b) => importanceOf(b).level - importanceOf(a).level || a.starts_at!.getTime() - b.starts_at!.getTime())[0];
  const estimated = open.filter((m) => m.estimate).slice(0, 5);
  const tip = TIPS[Math.floor(Date.now() / 86_400_000) % TIPS.length];
  const [counts] = await sql`SELECT (SELECT count(*)::int FROM match) matches, (SELECT count(*)::int FROM team) teams, (SELECT count(*)::int FROM player) players`;
  const p = (title: string, node: React.ReactNode, more?: string) => <Panel title={title} more={more}>{node}</Panel>;
  return [
    { id: "biggest", title: "Most important match coming", off: true, node: p("Most important match coming", biggest ? <MatchCard m={biggest} /> : <Empty>No match announced.</Empty>, "/upcoming") },
    { id: "today", title: "Today's matches", off: true, node: p("Today's matches", todays.length ? <ul className="list">{todays.map((m) => <li key={m.id}><div><Link href={`/matches/${m.id}`}>{m.a_name ?? "TBD"} vs {m.b_name ?? "TBD"}</Link><small>{m.event_name}</small></div></li>)}</ul> : <Empty>No match announced for today.</Empty>, "/upcoming") },
    { id: "favourites", title: "Who we think will win", off: estimated.length === 0, node: p("Who we think will win", <>{estimated.length ? <ul className="list">{estimated.map((m) => { const a = Math.round(m.estimate!.chanceA * 100); return <li key={m.id}><div><Link href={`/matches/${m.id}`}>{m.a_name} {a}% · {100 - a}% {m.b_name}</Link><small>{m.estimate!.confidence} confidence</small></div></li>; })}</ul> : <Empty>No coming match has enough history for an estimate.</Empty>}<Source>An estimate, not a fact.</Source></>, "/analysis") },
    { id: "streaks", title: "Hot teams", node: p("Hot teams", streak.length ? <Table head={["Team", "Wins in a row"]}>{streak.map((t) => <tr key={t.slug}><td><TeamLink slug={t.slug} name={t.name} /></td><td>{t.streak}</td></tr>)}</Table> : <Empty>No ranked team is on a run of 3 or more.</Empty>) },
    { id: "upsets", title: "Surprise results", node: p("Surprise results", upset.length ? <ul className="list">{upset.map((u) => <li key={u.id}><div><Link href={`/matches/${u.id}`}>{u.winner} (#{u.winner_rank}) beat {u.loser} (#{u.loser_rank})</Link><small><Day d={u.played_on} inline /></small></div></li>)}</ul> : <Empty>No big upset in the last 45 days of data.</Empty>) },
    { id: "power", title: "Our power ranking", off: true, node: p("Our power ranking", power.length ? <Table head={["#", "Team", "Rating"]}>{power.slice(0, 10).map((t, i) => <tr key={t.slug}><td className="rank">{i + 1}</td><td><TeamLink slug={t.slug} name={t.name} /></td><td>{Math.round(t.rating)}</td></tr>)}</Table> : <Empty>No ratings yet.</Empty>, "/analysis") },
    { id: "wins", title: "Most wins lately", off: true, node: p("Most wins, last 60 days", wins.length ? <Table head={["Team", "Won", "Played"]}>{wins.map((t) => <tr key={t.slug}><td><TeamLink slug={t.slug} name={t.name} /></td><td>{t.won}</td><td>{t.played}</td></tr>)}</Table> : <Empty>No recent results.</Empty>) },
    { id: "maps", title: "Most played maps", off: true, node: p("Most played maps at Majors", <>{maps.length ? <Table head={["Map", "Times played", "Average rounds"]}>{maps.map((m) => <tr key={m.map}><td>{m.map}</td><td>{m.played}</td><td>{m.rounds}</td></tr>)}</Table> : <Empty>No map data.</Empty>}<Source>Unofficial, from Wikipedia.</Source></>) },
    { id: "brackets", title: "Brackets", off: true, node: p("Brackets", brackets.length ? <ul className="list">{brackets.map((b) => <li key={b.ps_id}><div><Link href={`/brackets/${b.ps_id}`}>{b.league} {b.serie}</Link><small>{b.name}</small></div></li>)}</ul> : <Empty>No bracket yet.</Empty>, "/brackets") },
    { id: "spotlight", title: "Player of the day", off: true, node: p("Player of the day", player ? <><h3><Link href={`/players/${player.slug}`}>{player.nickname}</Link></h3><p className="explain">{[player.real_name, player.country, player.team].filter(Boolean).join(" · ")}</p><p>{player.summary.split("\n")[0].slice(0, 320)}…</p><Source>From Wikipedia, CC BY-SA 4.0.</Source></> : <Empty>No biography imported.</Empty>) },
    { id: "thisday", title: "On this day", off: true, node: p("On this day", history.length ? <ul className="list">{history.map((h) => <li key={h.id}><div><Link href={`/matches/${h.id}`}>{h.a} vs {h.b}: {h.winner} won</Link><small>{h.played_on.slice(0, 4)}</small></div></li>)}</ul> : <Empty>No match between ranked teams on this date in earlier years.</Empty>) },
    { id: "tip", title: "Word of the day", off: true, node: p("Word of the day", <><h3>{tip[0]}</h3><p>{tip[1]}</p></>, "/guide") },
    { id: "numbers", title: "The site in numbers", off: true, node: p("The site in numbers", <dl className="stats"><div className="stat"><dt>Matches</dt><dd>{counts.matches.toLocaleString("en-US")}</dd></div><div className="stat"><dt>Teams</dt><dd>{counts.teams.toLocaleString("en-US")}</dd></div><div className="stat"><dt>Players</dt><dd>{counts.players.toLocaleString("en-US")}</dd></div></dl>, "/coverage") },
  ];
}
