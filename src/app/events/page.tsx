import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { Day, Empty, Pager, Panel, Source, Table } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Events" };

export default async function Events({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const year = /^20\d\d$/.test(str(sp.year)) ? str(sp.year) : "", winner = str(sp.winner);
  const years = await sql`SELECT DISTINCT extract(year FROM starts_on)::int y FROM event WHERE starts_on IS NOT NULL ORDER BY 1 DESC`;
  const params = activeParams({ q, year, winner });
  const rows = await sql`SELECT slug, name, starts_on, ends_on, location, winner FROM event
    WHERE true ${q ? sql`AND name ILIKE ${like(q)}` : sql``} ${year ? sql`AND extract(year FROM starts_on) = ${Number(year)}` : sql``}
    ${winner ? sql`AND winner ILIKE ${like(winner)}` : sql``} ORDER BY starts_on DESC NULLS LAST, id LIMIT 50 OFFSET ${(pg - 1) * 50}`;
  return (
    <>
      <h1>Tournaments</h1>
      <Filters path="/events" active={Object.keys(params).length > 0} fields={[
        { name: "q", label: "Name", value: q },
        { name: "year", label: "Year", value: year, options: [["", "All"], ...years.map((r) => String(r.y))] },
        { name: "winner", label: "Winner", value: winner },
      ]} />
      <Panel title="Newest first">
        {rows.length ? <Table head={["Start", "Event", "Location", "Winner"]}>{rows.map((e) => <tr key={e.slug}><td><Day d={e.starts_on} /></td><td><Link href={`/events/${e.slug}`}>{e.name}</Link></td><td>{e.location ?? "—"}</td><td>{e.winner ?? "—"}</td></tr>)}</Table> : <Empty>No event matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
      <Source>From Wikidata, which covers only part of all tournaments. Brackets, stages and participants are not available yet.</Source>
    </>
  );
}
