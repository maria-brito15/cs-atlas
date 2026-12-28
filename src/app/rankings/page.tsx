import Link from "next/link";
import { parts, relative } from "../../lib/dates.ts";
import { ranking, rankingDates } from "../../lib/queries.ts";
import { str, type Search } from "../../lib/params.ts";
import { Day, Empty, PageHead, Panel, Source, Table, TeamLink } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Rankings" };
const REGIONS = ["global", "europe", "americas", "asia"];

export default async function Rankings({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const region = REGIONS.includes(str(sp.region)) ? str(sp.region) : "global";
  const dates = await rankingDates(region);
  const asOf = dates.includes(str(sp.date)) ? str(sp.date) : dates[0];
  const prev = dates[dates.indexOf(asOf) + 1] ?? null;
  const team = str(sp.team), top = ["10", "30", "100", "all"].includes(str(sp.top)) ? str(sp.top) : "";
  const all = asOf ? await ranking(region, asOf, prev) : [];
  // the top 50 unless asked otherwise; a team search looks through everyone
  const limit = top === "all" || (!top && team) ? Infinity : Number(top || 50);
  const rows = all.filter((r) => r.position <= limit && (!team || r.name.toLowerCase().includes(team.toLowerCase())));
  const move = (r: (typeof rows)[number]) =>
    !prev ? "—" : r.previous == null ? <span className="dim">new</span> : r.previous === r.position ? <span className="dim">=</span> : r.previous > r.position ? <span className="up">▲ {r.previous - r.position}</span> : <span className="down">▼ {r.position - r.previous}</span>;
  const query = activeParams({ region: region === "global" ? "" : region, date: str(sp.date) ? asOf ?? "" : "", team, top });
  return (
    <>
      <PageHead eyebrow="World rankings" title="Valve Regional Standings" lead={asOf && <><span>Published <Day d={asOf} inline /></span>{prev && <span>Movement since <Day d={prev} inline /></span>}</>}>
        <Link className="button" href="/analysis">Our own ratings</Link>
      </PageHead>
      <nav className="tabs" aria-label="Region">{REGIONS.map((r) => <Link key={r} href={r === "global" ? "/rankings" : `/rankings?region=${r}`} aria-current={r === region ? "page" : undefined}>{r}</Link>)}</nav>
      <Filters path="/rankings" active={Object.keys(query).length > 0} applied={query} fields={[
        { name: "region", label: "Region", value: region, options: REGIONS },
        { name: "date", label: "Snapshot", value: asOf ?? "", options: dates.map((d): [string, string] => [d, `${parts(d).weekday}, ${parts(d).full} · ${relative(d)}`]) },
        { name: "team", label: "Team name", value: team },
        { name: "top", label: "Show", value: top, options: [["", "Top 50"], ["10", "Top 10"], ["30", "Top 30"], ["100", "Top 100"], ["all", "Everyone"]] },
      ]} />
      <Panel title={`${region[0].toUpperCase()}${region.slice(1)} ranking`}>
        {rows.length ? <Table head={["#", "Change", "Team", "Points", "Roster"]}>{rows.map((r) => <tr key={r.position}><td className="rank">{r.position}</td><td>{move(r)}</td><td><TeamLink slug={r.slug} name={r.name} /></td><td><span className="rate"><span className="meter" aria-hidden="true"><span style={{ width: `${(r.points / all[0].points) * 100}%` }} /></span>{r.points}</span></td><td>{r.roster.join(", ")}</td></tr>)}</Table> : <Empty>{all.length ? "No team in this ranking matches." : "No ranking imported."}</Empty>}
        {rows.length < all.length && !team && <p className="source">Showing {rows.length} of {all.length} ranked teams. <Link href={`/rankings?${new URLSearchParams({ ...query, top: "all" })}`}>Show everyone</Link></p>}
      </Panel>
      <Source>{rows[0] && <a href={rows[0].source_url} rel="noopener noreferrer">Original publication ↗</a>} Points and methodology are Valve's; event data for the standings provided by HLTV.org. The HLTV world ranking is not included (no authorisation).</Source>
    </>
  );
}
