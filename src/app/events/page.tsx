import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { DateTile, Day, Empty, PageHead, Pager, Panel, Source } from "../components/ui.tsx";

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
      <PageHead eyebrow="Competitions" title="Tournaments" lead="Championships and their winners. Majors, the biggest events in the game, are marked."><Link className="button" href="/history">Major champions</Link></PageHead>
      <Filters path="/events" active={Object.keys(params).length > 0} applied={params} fields={[
        { name: "q", label: "Name", value: q },
        { name: "year", label: "Year", value: year, options: [["", "All"], ...years.map((r) => String(r.y))] },
        { name: "winner", label: "Winner", value: winner },
      ]} />
      <Panel title="Newest first">
        {rows.length ? <ul className="list">{rows.map((e) => (
          <li key={e.slug}>
            {e.starts_on ? <DateTile d={e.starts_on} /> : <span className="tile"><b>?</b></span>}
            <div><Link href={`/events/${e.slug}`}><strong>{e.name}</strong></Link>{/\bmajor\b/i.test(e.name) && <> <span className="medal gold">Major</span></>}<small>{e.starts_on ? <Day d={e.starts_on} inline /> : "Date unknown"}{e.location && ` · ${e.location}`}</small></div>
            {e.winner && <div className="push"><small>Winner</small><strong>{e.winner}</strong></div>}
          </li>
        ))}</ul> : <Empty>No event matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
      <Source>From Wikidata, which covers only part of all tournaments. Brackets, stages and participants are not available yet.</Source>
    </>
  );
}
