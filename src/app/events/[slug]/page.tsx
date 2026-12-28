import { Elsewhere } from "../../components/Elsewhere.tsx";
import type { MatchRow } from "../../../lib/queries.ts";
import { matches } from "../../../lib/queries.ts";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { About } from "../../components/About.tsx";
import { FollowButton } from "../../components/Client.tsx";
import { Day, Empty, MatchList, Panel, Profile, Source, TeamLink } from "../../components/ui.tsx";

export default async function Event({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replaceAll("\0", "");
  const [e] = await sql`SELECT e.*, x.url source FROM event e LEFT JOIN external_id x ON x.entity_type = 'event' AND x.entity_id = e.id WHERE e.slug = ${slug}`;
  if (!e) notFound();
  // the schedule and this event list come from different sources, so only an identical name links them
  const games: MatchRow[] = (await Promise.all([
    matches({ event: e.name, status: ["scheduled", "running"], limit: 50 }),
    matches({ event: e.name, limit: 50 }),
  ])).flat();
  const taking = new Map(games.flatMap((g) => [[g.a_slug, g.a_name], [g.b_slug, g.b_name]]).filter(([s]) => s) as [string, string][]);
  return (
    <>
      <Profile eyebrow={/\bmajor\b/i.test(e.name) ? "Tournament · Major" : "Tournament"} title={e.name} subtitle={e.winner && <>Winner: <strong>{e.winner}</strong></>} facts={<>
        {e.starts_on ? <span>Starts <Day d={e.starts_on} inline /></span> : <span>Date unknown</span>}
        {e.ends_on && <span>Ends <Day d={e.ends_on} inline /></span>}
        {e.location && <span>{e.location}</span>}
        {e.website && <a href={e.website} rel="noopener noreferrer">Official website ↗</a>}
      </>}>
        <FollowButton kind="event" slug={e.slug} name={e.name} />
      </Profile>
      <About type="event" id={e.id} />
      {games.length ? (
        <>
          <Panel title="Teams in recorded matches"><ul className="chips">{[...taking].map(([s, name]) => <li key={s}><TeamLink slug={s} name={name} /></li>)}</ul></Panel>
          <Panel title="Matches"><MatchList rows={games} /></Panel>
        </>
      ) : <p className="source">Participants, matches and bracket are not linked to this tournament by the connected sources.</p>}
      <Elsewhere kind="event" query={e.name} />
      <Source>{e.source && <a href={e.source} rel="noopener noreferrer">Source: Wikidata ↗</a>}</Source>
    </>
  );
}
