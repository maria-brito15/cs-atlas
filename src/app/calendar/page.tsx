import { parts } from "../../lib/dates.ts";
import Link from "next/link";
import { calendarItems } from "../../lib/calendar.ts";
import { date, type Search } from "../../lib/params.ts";
import { PageHead, DateTile, Day, Empty, Panel, Source } from "../components/ui.tsx";
import { LocalTime } from "../components/Client.tsx";

export const metadata = { title: "Calendar" };

export default async function Calendar({ searchParams }: { searchParams: Search }) {
  const from = date((await searchParams).from) ?? new Date().toISOString().slice(0, 10);
  const { events, games } = await calendarItems(from);
  return (
    <>
      <PageHead eyebrow="Matches" title="Calendar" lead="Tournaments and scheduled matches from a date you choose." />
      <form className="filters"><label>From<input type="date" name="from" defaultValue={from} /></label><button>Show</button><a href="/calendar.ics">Export .ics</a></form>
      <div className="grid">
        <Panel title="Tournaments">{events.length ? <ul className="list">{events.map((e) => <li key={e.slug}><DateTile d={e.starts_on} /><div><Link href={`/events/${e.slug}`}>{e.name}</Link><small><Day d={e.starts_on} inline />{e.ends_on && <> · ends {parts(e.ends_on).weekday}, {parts(e.ends_on).full}</>}</small></div></li>)}</ul> : <Empty>No tournaments from this date in the connected sources.</Empty>}</Panel>
        <Panel title="Matches (your local time)">{games.length ? <ul>{games.map((g) => <li key={g.id}><Day d={g.starts_at.toISOString().slice(0, 10)} /> <LocalTime iso={g.starts_at.toISOString()} /> <Link href={`/matches/${g.id}`}>{g.a} vs {g.b}</Link></li>)}</ul> : <Empty>No scheduled matches: the schedule source (PandaScore) has no data here.</Empty>}</Panel>
      </div>
      <Source>The list is not exhaustive.</Source>
    </>
  );
}
