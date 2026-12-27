import { Elsewhere } from "../../components/Elsewhere.tsx";
import { today } from "../../../lib/dates.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchCard } from "../../components/MatchCard.tsx";
import { match, matches, upcomingDetailed } from "../../../lib/queries.ts";
import { Day, Empty, MatchList, PageHead, Panel, Source, TeamLink } from "../../components/ui.tsx";
import { LocalTime } from "../../components/Client.tsx";

export default async function Match({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = /^\d{1,9}$/.test(id) ? await match(Number(id)) : null;
  if (!m) notFound();
  const sides = [[m.team_a, m.a_name], [m.team_b, m.b_name]].filter(([teamId]) => teamId !== null) as [number, string][];
  const [meetings, ...forms] = await Promise.all([
    sides.length === 2 ? matches({ team: sides[0][0], opponent: sides[1][0], limit: 11 }) : [],
    ...sides.map(([team]) => matches({ team, limit: 11 })),
  ]);
  const earlier = meetings.filter((x) => x.id !== m.id).slice(0, 10);
  const wins = (team: number) => earlier.filter((x) => x.winner === team).length;
  return (
    <>
      <PageHead title={`${m.a_name ?? "TBD"} vs ${m.b_name ?? "TBD"}`} lead={<>
        <Day d={m.played_on} inline />
        {m.starts_at && <LocalTime iso={m.starts_at.toISOString()} />}
        <span>{m.status}</span>
        {m.winner && <span>Winner: <strong>{m.winner === m.team_a ? m.a_name : m.b_name}</strong></span>}
        {m.score_a != null && <span>Series {m.score_a}:{m.score_b}</span>}
        {m.lan && <span>LAN</span>}
        {m.event_name && <span>{m.event_name}</span>}
      </>}>
        {m.a_slug && <TeamLink slug={m.a_slug} name={m.a_name!} />}
        {m.b_slug && <TeamLink slug={m.b_slug} name={m.b_name!} />}
      </PageHead>
      {m.stream_url && <p><a href={m.stream_url} rel="noopener noreferrer">Official broadcast ↗</a></p>}
      {(m.status === "scheduled" || m.status === "running") && m.starts_at && <div className="cards">{(await upcomingDetailed({ id: m.id })).map((d) => <MatchCard key={d.id} m={d} />)}</div>}
      {m.map_scores && (
        <div className="panel"><h2><span>Map and round scores</span></h2>
          <p><span className="unofficial">Unofficial · may not be 100% correct</span></p>
          <table><thead><tr><th scope="col">Map</th><th scope="col">{m.a_name}</th><th scope="col">{m.b_name}</th></tr></thead>
            <tbody>{m.map_scores.map((x, i) => <tr key={i}><th scope="row">{x.map ?? `Map ${i + 1}`}</th><td className={x.a > x.b ? "up" : "dim"}>{x.a}</td><td className={x.b > x.a ? "up" : "dim"}>{x.b}</td></tr>)}</tbody></table>
          <p className="source">Rounds won per map, from <a href={m.map_source!} rel="noopener noreferrer">this Wikipedia article</a> (CC BY-SA 4.0).</p>
        </div>
      )}
      {!m.map_scores && m.games?.length > 0 && (
        <div className="panel"><h2><span>Map by map</span></h2>
          <ol>{m.games.map((g: { n: number; winner: number; forfeit: boolean }) => <li key={g.n}>Map {g.n}: <strong>{g.winner === m.team_a ? m.a_name : m.b_name}</strong> won{g.forfeit && " (forfeit)"}</li>)}</ol>
          <p className="source">Map names and round scores are not included in our data plan.</p>
        </div>
      )}
      {m.stage_id && <p><Link className="button" href={`/brackets/${m.stage_id}`}>See the bracket and stage</Link></p>}
      <div className="grid">
        {sides.map(([teamId, name]) => {
          const five = m.lineup.filter((p) => p.team_id === teamId);
          return (
            <Panel key={teamId} title={`${name} lineup`}>
              {five.length ? <ul className="chips">{five.map((p) => <li key={p.slug}><Link href={`/players/${p.slug}`}>{p.nickname}</Link></li>)}</ul> : <Empty>Lineup not published for this team.</Empty>}
            </Panel>
          );
        })}
      </div>
      {sides.length === 2 && (
        <Panel title={earlier.length ? `Recent meetings: ${m.a_name} ${wins(sides[0][0])} – ${wins(sides[1][0])} ${m.b_name}` : "Recent meetings"}>
          <MatchList rows={earlier} empty="No other meeting recorded between these two teams." />
        </Panel>
      )}
      <div className="grid">
        {sides.map(([team, name], i) => {
          const last = forms[i].filter((x) => x.id !== m.id).slice(0, 10).reverse();
          return (
            <Panel key={team} title={`${name}: latest results`}>
              {last.length ? <div className="form">{last.map((g) => { const win = g.winner === team; const other = g.team_a === team ? g.b_name : g.a_name; return <Link key={g.id} href={`/matches/${g.id}`} className={win ? "w" : "l"} title={`${win ? "Won" : "Lost"} vs ${other}, ${g.played_on}`} aria-label={`${win ? "Won" : "Lost"} vs ${other}`}>{win ? "W" : "L"}</Link>; })}</div> : <Empty>No recorded result.</Empty>}
              <Source>Oldest to newest, as recorded today.</Source>
            </Panel>
          );
        })}
      </div>
      <Panel title="Maps, scores and player statistics"><Empty>Player statistics and map vetoes are not available from any connected source.</Empty></Panel>
      <Elsewhere kind="match" query={[m.a_name, m.b_name].filter(Boolean).join(" ") || (m.event_name ?? "")} />
      <Source>Source: {m.origin === "pandascore" ? "PandaScore" : "Valve Regional Standings"}. Last verified <Day d={today(m.verified_at)} inline />. {m.source_url && <a href={m.source_url} rel="noopener noreferrer">Original snapshot ↗</a>}</Source>
    </>
  );
}
