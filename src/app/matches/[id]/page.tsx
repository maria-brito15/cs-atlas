import { Elsewhere } from "../../components/Elsewhere.tsx";
import { today } from "../../../lib/dates.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchCard } from "../../components/MatchCard.tsx";
import { match, matches, upcomingDetailed } from "../../../lib/queries.ts";
import { Badge, Day, Empty, Form, MatchList, Panel, Source } from "../../components/ui.tsx";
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
  const live = m.status === "running";
  const upcomingNow = (m.status === "scheduled" || live) && m.starts_at;
  const detail = upcomingNow ? (await upcomingDetailed({ id: m.id }))[0] : null;
  const contender = (teamId: number | null, slug: string | null, name: string | null) => !name
    ? <span className="contender"><span className="badge lg" aria-hidden="true">?</span><b>TBD</b></span>
    : <Link className={m.winner && m.winner !== teamId ? "contender lost" : "contender"} href={`/teams/${slug}`}><Badge name={name} size="lg" /><b>{name}</b>{m.winner === teamId && <small>Winner</small>}</Link>;
  const score = m.score_a != null && m.score_b != null ? `${m.score_a} : ${m.score_b}` : m.winner ? (m.winner === m.team_a ? "W – L" : "L – W") : "VS";
  return (
    <>
      <section className="matchhero">
        <span className="eyebrow">{live ? "● Live now" : m.status === "finished" ? "Final result" : m.status}{m.lan && " · LAN"}</span>
        <h1 className="vh">{m.a_name ?? "TBD"} vs {m.b_name ?? "TBD"}</h1>
        <div className="board">
          {contender(m.team_a, m.a_slug, m.a_name)}
          <div className="middle"><strong>{score}</strong>{m.score_a != null && <small>maps</small>}</div>
          {contender(m.team_b, m.b_slug, m.b_name)}
        </div>
        <p className="meta">
          {m.event_name && <span>{m.event_name}</span>}
          <Day d={m.played_on} inline />
          {m.starts_at && <LocalTime iso={m.starts_at.toISOString()} timeOnly />}
        </p>
        <p className="actions">
          {m.stream_url && <a className="button primary" href={m.stream_url} rel="noopener noreferrer">▶ Official broadcast ↗</a>}
          {m.stage_id && <Link className="button" href={`/brackets/${m.stage_id}`}>Bracket and stage</Link>}
          {sides.length === 2 && <Link className="button" href={`/compare?a=${m.a_slug}&b=${m.b_slug}`}>Compare teams</Link>}
        </p>
      </section>
      {detail && <div className="cards"><MatchCard m={detail} bare /></div>}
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
      {sides.length > 0 && (
        <div className="grid">
          {sides.map(([teamId, name], i) => {
            const five = m.lineup.filter((p) => p.team_id === teamId);
            const last = forms[i].filter((x) => x.id !== m.id).slice(0, 10).reverse();
            return (
              <Panel key={teamId} title={name}>
                {five.length ? <ul className="lineup" aria-label={`${name} lineup`}>{five.map((p) => <li key={p.slug}><Link href={`/players/${p.slug}`}><Badge name={p.nickname} person photo={p.photo_url} size="lg" />{p.nickname}</Link></li>)}</ul> : <Empty>Lineup not published for this match.</Empty>}
                <h3 className="dayhead">Latest results</h3>
                {last.length ? <Form games={last} team={() => teamId} /> : <Empty>No recorded result.</Empty>}
                <Source>Oldest to newest, as recorded today.</Source>
              </Panel>
            );
          })}
        </div>
      )}
      {sides.length === 2 && (
        <Panel title={earlier.length ? `Recent meetings: ${m.a_name} ${wins(sides[0][0])} – ${wins(sides[1][0])} ${m.b_name}` : "Recent meetings"}>
          <MatchList rows={earlier} empty="No other meeting recorded between these two teams." />
        </Panel>
      )}
      <Elsewhere kind="match" query={[m.a_name, m.b_name].filter(Boolean).join(" ") || (m.event_name ?? "")} />
      <Source>Source: {m.origin === "pandascore" ? "PandaScore" : "Valve Regional Standings"}. Last verified <Day d={today(m.verified_at)} inline />. {m.source_url && <a href={m.source_url} rel="noopener noreferrer">Original snapshot ↗</a>}</Source>
    </>
  );
}
