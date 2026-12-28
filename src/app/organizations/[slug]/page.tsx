import { Elsewhere } from "../../components/Elsewhere.tsx";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { awards } from "../../../lib/queries.ts";
import { About } from "../../components/About.tsx";
import { approxDate } from "../../../lib/text.ts";
import { Awards, Day, Empty, Flag, Panel, Profile, Source, Table, TeamLink, pct } from "../../components/ui.tsx";

export default async function Organization({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replaceAll("\0", "");
  const [o] = await sql`SELECT * FROM organization WHERE slug = ${slug}`;
  if (!o) notFound();
  const [squads, honours] = await Promise.all([
    sql`SELECT t.slug, t.name, t.org_link, count(m.id)::int played, count(m.id) FILTER (WHERE m.winner = t.id)::int won, max(m.played_on) last
      FROM team t LEFT JOIN match m ON t.id IN (m.team_a, m.team_b) AND m.status = 'finished' WHERE t.organization_id = ${o.id} GROUP BY t.id ORDER BY played DESC, t.name`,
    awards("organization", o.id),
  ]);
  return (
    <>
      <Profile eyebrow="Organization" title={o.name} badgeName={o.name} facts={<>
        {o.country && <Flag country={o.country} />}
        {o.founded && <span>Founded {approxDate(o.founded)}</span>}
        {o.dissolved && <span>Dissolved {approxDate(o.dissolved)}</span>}
        {o.website && <a href={o.website} rel="noopener noreferrer">Official site ↗</a>}
      </>} />
      <About type="organization" id={o.id} />
      <Panel title="Counter-Strike squads">
        {squads.length ? <Table head={["Squad", "Linked by", "Matches", "Win rate", "Last match"]}>{squads.map((t) => <tr key={t.slug}><td><TeamLink slug={t.slug} name={t.name} /></td><td>{t.org_link === "same-name" ? "same name" : "squad naming"}</td><td>{t.played}</td><td>{pct(t.won, t.played)}</td><td><Day d={t.last} /></td></tr>)}</Table> : <Empty>No squad in the database matches this organization by name.</Empty>}
      </Panel>
      <Elsewhere kind="organization" query={o.name} />
      <Panel title="Awards"><Awards rows={honours} /></Panel>
      <Source><a href={`https://www.wikidata.org/wiki/${o.wikidata_id}`} rel="noopener noreferrer">Source: Wikidata ↗</a> Squad links are made by name, not by an ownership record.</Source>
    </>
  );
}
