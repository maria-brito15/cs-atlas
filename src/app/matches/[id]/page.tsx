import { today } from "../../../lib/dates.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { match } from "../../../lib/queries.ts";
import { Day, Empty, PageHead, Panel, Source, TeamLink } from "../../components/ui.tsx";
import { LocalTime } from "../../components/Client.tsx";

export default async function Match({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = /^\d{1,9}$/.test(id) ? await match(Number(id)) : null;
  if (!m) notFound();
  return (
    <>
      <PageHead title={`${m.a_name} vs ${m.b_name}`} lead={<>
        <Day d={m.played_on} inline />
        {m.starts_at && <LocalTime iso={m.starts_at.toISOString()} />}
        <span>{m.status}</span>
        {m.winner && <span>Winner: <strong>{m.winner === m.team_a ? m.a_name : m.b_name}</strong></span>}
        {m.score_a != null && <span>Series {m.score_a}:{m.score_b}</span>}
        {m.lan && <span>LAN</span>}
        {m.event_name && <span>{m.event_name}</span>}
      </>}>
        <TeamLink slug={m.a_slug} name={m.a_name} />
        <TeamLink slug={m.b_slug} name={m.b_name} />
      </PageHead>
      {m.stream_url && <p><a href={m.stream_url} rel="noopener noreferrer">Official broadcast ↗</a></p>}
      <div className="grid">
        {[[m.team_a, m.a_name], [m.team_b, m.b_name]].map(([teamId, name]) => {
          const five = m.lineup.filter((p) => p.team_id === teamId);
          return (
            <Panel key={teamId as number} title={`${name} lineup`}>
              {five.length ? <ul className="chips">{five.map((p) => <li key={p.slug}><Link href={`/players/${p.slug}`}>{p.nickname}</Link></li>)}</ul> : <Empty>Lineup not published for this team.</Empty>}
            </Panel>
          );
        })}
      </div>
      <Panel title="Maps, scores and player statistics"><Empty>Unavailable: no connected source provides them.</Empty></Panel>
      <Source>Source: {m.origin === "pandascore" ? "PandaScore" : "Valve Regional Standings"}. Last verified <Day d={today(m.verified_at)} inline />. {m.source_url && <a href={m.source_url} rel="noopener noreferrer">Original snapshot ↗</a>}</Source>
    </>
  );
}
