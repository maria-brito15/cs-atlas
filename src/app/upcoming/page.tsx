import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { upcomingDetailed } from "../../lib/queries.ts";
import { str, type Search } from "../../lib/params.ts";
import { phase } from "../../lib/stakes.ts";
import { today } from "../../lib/dates.ts";
import { Day, Empty, PageHead, Source } from "../components/ui.tsx";
import { CardList, importanceOf } from "../components/MatchCard.tsx";
import { AutoRefresh } from "../components/Client.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Schedule" };
const VIEWS = [["played", "Already played"], ["live", "Live now"], ["next", "Coming up"]] as const;
const LEVELS = [["0", "All events"], ["3", "Big events and up"], ["4", "Elite and Majors"]] as const;

export default async function Schedule({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const show = VIEWS.find(([v]) => v === str(q.show))?.[0] ?? "next";
  const min = ["3", "4"].includes(str(q.min)) ? Number(str(q.min)) : 0;
  const [open, done, [last]] = await Promise.all([
    upcomingDetailed({ days: 30 }), upcomingDetailed({ finishedDays: 3 }),
    sql`SELECT finished_at FROM sync_run WHERE source = 'pandascore' AND status = 'ok' ORDER BY id DESC LIMIT 1`,
  ]);
  const by = {
    played: done, live: open.filter((m) => ["live", "due"].includes(phase(m.status, m.starts_at))), next: open.filter((m) => phase(m.status, m.starts_at) === "next"),
  };
  const find = str(q.find);
  const has = (m: (typeof done)[number]) => !find || `${m.a_name} ${m.b_name} ${m.stage?.league ?? m.event_name}`.toLowerCase().includes(find.toLowerCase());
  const rows = by[show].filter((m) => importanceOf(m).level >= min && has(m));
  const age = last ? Math.round((Date.now() - last.finished_at.getTime()) / 60_000) : null;
  const link = (v: string, l: number) => `/upcoming?${new URLSearchParams(activeParams({ show: v, min: l ? String(l) : "", find }))}`;
  const none = { played: "No result in the last 3 days.", live: "No match is reported live right now.", next: "No match announced for the next 30 days." };
  return (
    <>
      <PageHead title="Schedule" lead={<span><Day d={today()} inline /></span>}><Link className="button" href="/guide">New to Counter-Strike?</Link></PageHead>
      <nav className="tabs" aria-label="When">{VIEWS.map(([v, label]) => <Link key={v} href={link(v, min)} aria-current={show === v ? "page" : undefined} className={v}>{label} <b>{by[v].length}</b></Link>)}</nav>
      <ul className="chips">{LEVELS.map(([v, label]) => <li key={v}><Link href={link(show, Number(v))} aria-current={String(min) === v ? "true" : undefined}>{label}</Link></li>)}</ul>
      <form className="filters" action="/upcoming">
        <input type="hidden" name="show" value={show} />{min > 0 && <input type="hidden" name="min" value={min} />}
        <label>Team or tournament<input key={find} name="find" defaultValue={find} maxLength={80} /></label><button>Filter</button>
        {find && <Link className="button" href={`/upcoming?show=${show}`}>Clear</Link>}
      </form>
      {age !== null && <p className={age > 15 && show === "live" ? "source warn" : "source"}>Updated {age < 1 ? "just now" : age < 120 ? `${age} minutes ago` : `${Math.round(age / 60)} hours ago`}.{age > 15 && show === "live" && " This is too old to trust for live matches: run pnpm live to refresh every 5 minutes."}</p>}
      {show === "live" && <AutoRefresh seconds={60} />}
      {!last ? <Empty>No schedule source is connected. Put PANDASCORE_TOKEN=your-token in the .env file and run: pnpm sync pandascore</Empty>
        : !rows.length ? <Empty>{none[show]}{(min > 0 || find) && by[show].length > 0 && ` ${by[show].length} are hidden by your filters.`}</Empty>
        : <CardList rows={rows} />}
      <Source>Schedule, brackets, broadcasts and event tiers: PandaScore. World ranking and the history behind our estimates: Valve. <Link href="/analysis">How the estimate works and how often it is right</Link>. Estimates are for following the game, not for betting.</Source>
    </>
  );
}
