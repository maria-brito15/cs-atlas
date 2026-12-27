import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { Day, Empty, Pager, Panel, Source, Table } from "../components/ui.tsx";

export const metadata = { title: "Events" };

export default async function Events({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const rows = await sql`SELECT slug, name, starts_on, ends_on, location, winner FROM event
    ${q ? sql`WHERE name ILIKE ${like(q)}` : sql``} ORDER BY starts_on DESC NULLS LAST, id LIMIT 50 OFFSET ${(pg - 1) * 50}`;
  return (
    <>
      <h1>Tournaments</h1>
      <form className="filters"><label>Name<input name="q" defaultValue={q} maxLength={80} /></label><button>Filter</button></form>
      <Panel title="Newest first">
        {rows.length ? <Table head={["Start", "Event", "Location", "Winner"]}>{rows.map((e) => <tr key={e.slug}><td><Day d={e.starts_on} /></td><td><Link href={`/events/${e.slug}`}>{e.name}</Link></td><td>{e.location ?? "—"}</td><td>{e.winner ?? "—"}</td></tr>)}</Table> : <Empty>No event matches.</Empty>}
        <Pager page={pg} count={rows.length} params={q ? { q } : ({} as Record<string, string>)} />
      </Panel>
      <Source>From Wikidata, which covers only part of all tournaments. Brackets, stages and participants are not available yet.</Source>
    </>
  );
}
