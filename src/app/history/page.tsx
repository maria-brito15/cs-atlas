import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { flag } from "../../lib/identity.ts";
import { Empty, PageHead, Panel, Source, Stat, Table } from "../components/ui.tsx";

export const metadata = { title: "History and champions" };

const ERAS = [
  ["1999–2003", "Counter-Strike starts as a Half-Life mod; version 1.6 arrives in 2003."],
  ["2001–2011", "The 1.6 era: CPL, World Cyber Games and the Esports World Cup crown the champions."],
  ["2004", "Counter-Strike: Source is released; the scene is divided."],
  ["2012", "Global Offensive (CS:GO) reunites the scene."],
  ["2013", "Valve's Majors begin."],
  ["2023", "Counter-Strike 2 replaces CS:GO. The first CS2 Major is Copenhagen 2024."],
];

const Flagged = ({ name, country }: { name: string | null; country: string | null }) => !name ? <span className="dim">—</span>
  : <>{country && <span className="flag" role="img" aria-label={country} title={country}>{flag(country)} </span>}{name}</>;

export default async function History() {
  const [majors, eswc] = await Promise.all([
    sql`SELECT * FROM champion WHERE series = 'Major' ORDER BY ord DESC`,
    sql`SELECT * FROM champion WHERE series = 'ESWC' AND game <> 'CS:GO' ORDER BY year DESC, ord`,
  ]);
  const count = new Map<string, { titles: number; finals: number; last: number }>();
  for (const m of [...majors].reverse()) for (const [team, won] of [[m.winner, true], [m.runner_up, false]] as const) {
    if (!team) continue;
    const c = count.get(team) ?? { titles: 0, finals: 0, last: 0 };
    count.set(team, { titles: c.titles + (won ? 1 : 0), finals: c.finals + 1, last: m.year });
  }
  const table = [...count].filter(([, c]) => c.titles).sort((a, b) => b[1].titles - a[1].titles || b[1].finals - a[1].finals);
  return (
    <>
      <PageHead title="History and champions" lead={<span>From Counter-Strike 1.6 to CS2.</span>}><Link className="button" href="/cs2">CS2 basics</Link></PageHead>
      {majors.length > 0 && (
        <dl className="stats">
          <Stat label="Majors played" value={majors.length} hint={`${majors.at(-1)!.year}–${majors[0].year}`} />
          <Stat label="Different champions" value={table.length} />
          <Stat label="Most titles" value={table[0][1].titles} hint={table.filter((t) => t[1].titles === table[0][1].titles).map((t) => t[0]).join(", ")} />
          <Stat label="Most finals" value={Math.max(...[...count.values()].map((c) => c.finals))} hint={[...count].sort((a, b) => b[1].finals - a[1].finals)[0][0]} />
        </dl>
      )}
      <Panel title="The eras"><ol className="timeline">{ERAS.map(([y, t]) => <li key={y} className="move"><time>{y}</time><p>{t}</p></li>)}</ol></Panel>
      <Panel title="Major champions">
        {majors.length ? <Table head={["Year", "Game", "Major", "Champion", "Final", "Runner-up", "MVP"]}>{majors.map((m) => <tr key={m.ord}><td>{m.year}</td><td>{m.game}</td><td>{m.event}</td><td><strong><Flagged name={m.winner} country={m.winner_country} /></strong></td><td>{m.result}</td><td>{m.runner_up ?? "—"}</td><td><Flagged name={m.mvp} country={m.mvp_country} /></td></tr>)}</Table> : <Empty>Not imported yet: run pnpm sync history.</Empty>}
      </Panel>
      <div className="grid">
        <Panel title="Major titles by name">{table.length ? <Table head={["Champion", "Titles", "Finals", "Last final"]}>{table.map(([team, c]) => <tr key={team}><td>{team}</td><td>{c.titles}</td><td>{c.finals}</td><td>{c.last}</td></tr>)}</Table> : <Empty>No data.</Empty>}</Panel>
        <Panel title="Before the Majors: Esports World Cup">{eswc.length ? <Table head={["Year", "Game", "Champion"]}>{eswc.map((e) => <tr key={e.ord}><td>{e.year}</td><td>{e.game}</td><td><strong>{e.winner}</strong></td></tr>)}</Table> : <Empty>No data.</Empty>}</Panel>
      </div>
      <Source>From Wikipedia (CC BY-SA 4.0): {[majors[0], eswc[0]].filter(Boolean).map((r) => <a key={r.series} href={r.source_url} rel="noopener noreferrer">{r.series === "Major" ? "Major Championships" : "Esports World Cup"} ↗ </a>)} Unofficial. A champion's flag is the organisation's home country (from Wikidata); its players may come from elsewhere. An MVP's flag is their nationality. Titles are counted by the name a team played under. CPL and World Cyber Games champions before 2013 are mostly not listed yet.</Source>
    </>
  );
}
