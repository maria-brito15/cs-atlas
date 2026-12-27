import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { Empty, Flag, Pager, Panel, Source, Table } from "../components/ui.tsx";

export const metadata = { title: "Organizations" };

export default async function Organizations({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const rows = await sql`SELECT o.slug, o.name, o.country, count(t.id)::int teams FROM organization o LEFT JOIN team t ON t.organization_id = o.id
    ${q ? sql`WHERE o.name ILIKE ${like(q)}` : sql``} GROUP BY o.id ORDER BY count(t.id) DESC, o.name, o.id LIMIT 50 OFFSET ${(pg - 1) * 50}`;
  return (
    <>
      <h1>Organizations</h1>
      <form className="filters"><label>Name<input name="q" defaultValue={q} maxLength={80} /></label><button>Filter</button></form>
      <Panel title="Most linked squads first">
        {rows.length ? <Table head={["Organization", "Country", "Linked squads"]}>{rows.map((o) => <tr key={o.slug}><td><Link href={`/organizations/${o.slug}`}>{o.name}</Link></td><td><Flag country={o.country} /></td><td>{o.teams}</td></tr>)}</Table> : <Empty>No organization matches.</Empty>}
        <Pager page={pg} count={rows.length} params={q ? { q } : ({} as Record<string, string>)} />
      </Panel>
      <Source>Organizations come from Wikidata. Acquisitions and ownership history are not available.</Source>
    </>
  );
}
