import { parts, relative } from "../../lib/dates.ts";
import { ranking, rankingDates } from "../../lib/queries.ts";
import { str, type Search } from "../../lib/params.ts";
import { Day, Empty, PageHead, Panel, Source, Table, TeamLink } from "../components/ui.tsx";

export const metadata = { title: "Rankings" };
const REGIONS = ["global", "europe", "americas", "asia"];

export default async function Rankings({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const region = REGIONS.includes(str(sp.region)) ? str(sp.region) : "global";
  const dates = await rankingDates(region);
  const asOf = dates.includes(str(sp.date)) ? str(sp.date) : dates[0];
  const prev = dates[dates.indexOf(asOf) + 1] ?? null;
  const rows = asOf ? await ranking(region, asOf, prev) : [];
  const move = (r: (typeof rows)[number]) =>
    !prev ? "—" : r.previous == null ? <span className="dim">new</span> : r.previous === r.position ? <span className="dim">=</span> : r.previous > r.position ? <span className="up">▲ {r.previous - r.position}</span> : <span className="down">▼ {r.position - r.previous}</span>;
  return (
    <>
      <PageHead title="Valve Regional Standings" lead={asOf && <><span>Published <Day d={asOf} inline /></span>{prev && <span>Change since <Day d={prev} inline /></span>}</>} />
      <form className="filters">
        <label>Region<select name="region" defaultValue={region}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label>Snapshot<select name="date" defaultValue={asOf}>{dates.map((d) => <option key={d} value={d}>{`${parts(d).weekday}, ${parts(d).full} · ${relative(d)}`}</option>)}</select></label>
        <button>Show</button>
      </form>
      <Panel title={`${region} ranking`}>
        {rows.length ? <Table head={["#", "Change", "Team", "Points", "Roster"]}>{rows.map((r) => <tr key={r.position}><td className="rank">{r.position}</td><td>{move(r)}</td><td><TeamLink slug={r.slug} name={r.name} /></td><td>{r.points}</td><td>{r.roster.join(", ")}</td></tr>)}</Table> : <Empty>No ranking imported.</Empty>}
      </Panel>
      <Source>{rows[0] && <a href={rows[0].source_url} rel="noopener noreferrer">Original publication ↗</a>} Methodology is Valve's; event data for the standings provided by HLTV.org. The HLTV world ranking is not included (no authorisation).</Source>
    </>
  );
}
