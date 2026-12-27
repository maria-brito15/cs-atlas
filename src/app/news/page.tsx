import { today } from "../../lib/dates.ts";
import { sql } from "../../lib/db.ts";
import { DateTile, Day, Empty, Panel, Source } from "../components/ui.tsx";

export const metadata = { title: "News" };

export default async function News() {
  const rows = await sql`SELECT title, url, published_at FROM news ORDER BY published_at DESC LIMIT 100`;
  return (
    <>
      <h1>Official Counter-Strike news</h1>
      <Panel title="Headlines">
        {rows.length ? <ul className="list">{rows.map((n) => <li key={n.url}><DateTile d={today(n.published_at)} /><div><a href={n.url} rel="noopener noreferrer">{n.title} ↗</a><small><Day d={today(n.published_at)} inline /></small></div></li>)}</ul> : <Empty>No news imported.</Empty>}
      </Panel>
      <Source>Headlines and links to Valve's announcements on Steam. No article text is republished; esports-journalism feeds are not connected.</Source>
    </>
  );
}
