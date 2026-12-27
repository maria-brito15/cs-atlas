import Link from "next/link";
import { RANGES, type MajorRun, type Range, type Tally, type splits } from "../../lib/insights.ts";
import { Empty, Panel, Source, Table, pct } from "./ui.tsx";

const Rate = ({ won, played }: Tally) => (
  <span className="rate"><span className="meter" aria-hidden="true"><span style={{ width: played ? `${(won / played) * 100}%` : 0 }} /></span>{pct(won, played)}</span>
);

export function SectionNav({ items }: { items: [string, string][] }) {
  return <nav className="sections" aria-label="On this page">{items.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>;
}

export function Performance({ data, range }: { data: Awaited<ReturnType<typeof splits>>; range: Range }) {
  return (
    <section id="performance" aria-label="Performance">
      <nav className="tabs" aria-label="Period">
        {Object.entries(RANGES).map(([v, label]) => <Link key={v} href={`?range=${v}#performance`} aria-current={v === range ? "page" : undefined} scroll={false}>{label}</Link>)}
      </nav>
      <div className="grid">
        <Panel title="Results by context">
          <Table head={["Context", "Matches", "Won", "Win rate"]}>{data.context.map((c) => <tr key={c.label}><td>{c.label}</td><td>{c.played}</td><td>{c.won}</td><td><Rate won={c.won} played={c.played} /></td></tr>)}</Table>
        </Panel>
        <Panel title="Win rate by month">
          {data.months.length ? (
            <>
              <ol className="columns" aria-hidden="true">{data.months.map((m) => <li key={m.month} title={`${m.month}: won ${m.won} of ${m.played}`}><span style={{ height: `${(m.won / m.played) * 100}%` }} /><small>{m.month.slice(5)}</small></li>)}</ol>
              <details><summary>Data table</summary><Table head={["Month", "Matches", "Win rate"]}>{data.months.map((m) => <tr key={m.month}><td>{m.month}</td><td>{m.played}</td><td>{pct(m.won, m.played)}</td></tr>)}</Table></details>
              <Source>Months with recorded matches, oldest first. Full height is 100%.</Source>
            </>
          ) : <Empty>No match in this period.</Empty>}
        </Panel>
        <Panel title="Most played opponents">
          {data.opponents.length ? <Table head={["Opponent", "Matches", "Win rate"]}>{data.opponents.map((o) => <tr key={o.slug}><td><Link href={`/teams/${o.slug}`}>{o.name}</Link></td><td>{o.played}</td><td><Rate won={o.won} played={o.played} /></td></tr>)}</Table> : <Empty>No match in this period.</Empty>}
        </Panel>
      </div>
    </section>
  );
}

const Finish = ({ v }: { v: MajorRun["finish"] }) => <span className={`medal ${v === "Champion" ? "gold" : v === "Runner-up" ? "silver" : ""}`}>{v}</span>;

export function MajorTable({ runs, team, uncounted }: { runs: MajorRun[]; team?: boolean; uncounted: { event: string; winner: string }[] }) {
  const gap = uncounted.length > 0 && <p className="source">Not counted: {uncounted.map((u) => `${u.event} (won by ${u.winner})`).join(", ")}. The champion's matches are not in our lineup data.</p>;
  if (!runs.length) return <><Empty>No Major match recorded. Lineups for Majors are available from 2024 only.</Empty>{gap}</>;
  return (
    <>
      <Table head={["Major", "Finish", ...(team ? [] : ["Team"]), "Recorded matches", "Won"]}>
        {runs.map((r) => (
          <tr key={`${r.event}-${r.team}`}><td><a href={r.source_url} rel="noopener noreferrer">{r.event} ↗</a></td><td><Finish v={r.finish} /></td>
            {!team && <td><Link href={`/teams/${r.slug}`}>{r.team}</Link></td>}<td>{r.played}</td><td>{r.won}</td></tr>
        ))}
      </Table>
      <Source>Unofficial: finals from Wikipedia, lineups and results from Valve's data. Stage matches that could not be paired are not counted.</Source>
      {gap}
    </>
  );
}

export function Equipment({ nickname }: { nickname: string }) {
  return (
    <Panel title="Setup and equipment">
      <p>PC hardware, peripherals and in-game settings are not shown here. We have no source we are allowed to copy them from, and old configurations would be easy to mistake for current ones.</p>
      <ul className="chips"><li><a href={`https://prosettings.net/?s=${encodeURIComponent(nickname)}`} target="_blank" rel="noopener noreferrer">Search on ProSettings ↗</a></li></ul>
      <Source>An outside site. Check the date it gives for each item.</Source>
    </Panel>
  );
}
