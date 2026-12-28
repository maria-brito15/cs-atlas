import Link from "next/link";
import { countries } from "../../lib/queries.ts";
import { sql } from "../../lib/db.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { PageHead, Empty, Flag, Pager, Panel, Source, Table } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Organizations" };

export default async function Organizations({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const country = str(sp.country), squads = str(sp.squads);
  const nations = await countries("organization");
  const params = activeParams({ q, country, squads });
  const rows = await sql`SELECT o.slug, o.name, o.country, count(t.id)::int teams FROM organization o LEFT JOIN team t ON t.organization_id = o.id
    WHERE true ${q ? sql`AND o.name ILIKE ${like(q)}` : sql``} ${country ? sql`AND o.country = ${country}` : sql``} GROUP BY o.id ${squads === "1" ? sql`HAVING count(t.id) > 0` : sql``} ORDER BY count(t.id) DESC, o.name, o.id LIMIT 50 OFFSET ${(pg - 1) * 50}`;
  return (
    <>
      <PageHead eyebrow="Directory" title="Organizations" lead="The clubs behind the squads." />
      <Filters path="/organizations" active={Object.keys(params).length > 0} applied={params} fields={[
        { name: "q", label: "Name", value: q },
        { name: "country", label: "Country", value: country, options: [["", "All"], ...nations] },
        { name: "squads", label: "Show", value: squads, options: [["", "All"], ["1", "With squads here"]] },
      ]} />
      <Panel title="Most linked squads first">
        {rows.length ? <Table head={["Organization", "Country", "Linked squads"]}>{rows.map((o) => <tr key={o.slug}><td><Link href={`/organizations/${o.slug}`}>{o.name}</Link></td><td><Flag country={o.country} /></td><td>{o.teams}</td></tr>)}</Table> : <Empty>No organization matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
      <Source>Organizations come from Wikidata. Acquisitions and ownership history are not available.</Source>
    </>
  );
}
