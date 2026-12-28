import { today } from "../../lib/dates.ts";
import { like, str, type Search } from "../../lib/params.ts";
import { sql } from "../../lib/db.ts";
import { PageHead, DateTile, Day, Empty, Panel, Source } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "News" };

export default async function News({ searchParams }: { searchParams: Search }) {
  const q = str((await searchParams).q);
  const rows = await sql`SELECT title, url, published_at FROM news ${q ? sql`WHERE title ILIKE ${like(q)}` : sql``} ORDER BY published_at DESC LIMIT 100`;
  return (
    <>
      <PageHead eyebrow="News" title="Official Counter-Strike news" lead="Announcements published by Valve on Steam." />
      <Filters path="/news" active={!!q} fields={[{ name: "q", label: "Words in the headline", value: q }]} />
      <Panel title="Headlines">
        {rows.length ? <ul className="list">{rows.map((n) => <li key={n.url}><DateTile d={today(n.published_at)} /><div><a href={n.url} rel="noopener noreferrer">{n.title} ↗</a><small><Day d={today(n.published_at)} inline /></small></div></li>)}</ul> : <Empty>No headline to show.</Empty>}
      </Panel>
      <Source>Headlines and links to Valve's announcements on Steam. No article text is republished; esports-journalism feeds are not connected.</Source>
    </>
  );
}
