import { Elsewhere } from "../../components/Elsewhere.tsx";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { About } from "../../components/About.tsx";
import { FollowButton } from "../../components/Client.tsx";
import { Day, Empty, PageHead, Panel, Source } from "../../components/ui.tsx";

export default async function Event({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replaceAll("\0", "");
  const [e] = await sql`SELECT e.*, x.url source FROM event e LEFT JOIN external_id x ON x.entity_type = 'event' AND x.entity_id = e.id WHERE e.slug = ${slug}`;
  if (!e) notFound();
  return (
    <>
      <PageHead title={e.name} lead={<>
        {e.starts_on ? <span>Starts <Day d={e.starts_on} inline /></span> : <span>Date unknown</span>}
        {e.ends_on && <span>Ends <Day d={e.ends_on} inline /></span>}
        {e.location && <span>{e.location}</span>}
        {e.winner && <span>Winner: <strong>{e.winner}</strong></span>}
        {e.website && <a href={e.website} rel="noopener noreferrer">Official website ↗</a>}
      </>}>
        <FollowButton kind="event" slug={e.slug} name={e.name} />
      </PageHead>
      <About type="event" id={e.id} />
      <Elsewhere kind="event" query={e.name} />
      <Panel title="Participants, matches and bracket"><Empty>Unavailable: the connected sources do not link matches to this tournament.</Empty></Panel>
      <Source>{e.source && <a href={e.source} rel="noopener noreferrer">Source: Wikidata ↗</a>}</Source>
    </>
  );
}
