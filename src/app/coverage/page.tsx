import { sql } from "../../lib/db.ts";
import { catalog, missingEnv } from "../../ingest/catalog.ts";
import { PageHead, Day, Panel, Source, Table } from "../components/ui.tsx";

export const metadata = { title: "Coverage" };

export default async function Coverage() {
  const [datasets, runs, [q]] = await Promise.all([
    sql`SELECT 'Teams' name, count(*)::int n, NULL::date a, NULL::date b FROM team
      UNION ALL SELECT 'Players', count(*), NULL, NULL FROM player
      UNION ALL SELECT 'Matches', count(*), min(played_on), max(played_on) FROM match
      UNION ALL SELECT 'Lineup appearances', count(*), NULL, NULL FROM match_player
      UNION ALL SELECT 'Ranking entries', count(*), min(as_of), max(as_of) FROM ranking_entry
      UNION ALL SELECT 'Ranking snapshots', count(DISTINCT as_of), min(as_of), max(as_of) FROM ranking_entry
      UNION ALL SELECT 'Events', count(*), min(starts_on), max(starts_on) FROM event
      UNION ALL SELECT 'Organizations', count(*), NULL, NULL FROM organization
      UNION ALL SELECT 'Awards', count(*), NULL, NULL FROM award
      UNION ALL SELECT 'Observed roster moves', count(*), min(first_at_to), max(first_at_to) FROM roster_move
      UNION ALL SELECT 'News headlines', count(*), min(published_at)::date, max(published_at)::date FROM news`,
    sql`SELECT DISTINCT ON (source) source, status, finished_at, error,
      (SELECT max(finished_at) FROM sync_run o WHERE o.source = r.source AND o.status = 'ok') last_ok FROM sync_run r ORDER BY source, id DESC`,
    sql`SELECT (SELECT count(*)::int FROM player WHERE uncertain) uncertain, (SELECT count(*)::int FROM external_id WHERE confidence = 'unconfirmed') unconfirmed,
      (SELECT count(*)::int FROM player WHERE real_name IS NOT NULL) bios, (SELECT count(*)::int FROM match WHERE score_a IS NOT NULL) scored`,
  ]);
  const providers = Object.values(catalog);
  const status = (p: (typeof providers)[number]) => {
    if (missingEnv(p).length) return "awaiting credentials";
    const r = runs.find((x) => x.source === p.id);
    return !r ? "never synchronised" : r.status === "ok" ? "working" : r.status === "failed" ? "last sync failed" : "syncing";
  };
  return (
    <>
      <PageHead eyebrow="Transparency" title="Data coverage and providers" lead="What is counted, where it comes from and what is missing." />
      <Panel title="Datasets (counted now)">
        <Table head={["Dataset", "Records", "From", "To"]}>{datasets.map((d) => <tr key={d.name}><td>{d.name}</td><td>{d.n.toLocaleString("en-US")}</td><td><Day d={d.a} /></td><td><Day d={d.b} /></td></tr>)}</Table>
      </Panel>
      <Panel title="Providers">
        <Table head={["Provider", "Status", "Provides", "Last success", "Last error", "Terms"]}>{providers.map((p) => {
          const r = runs.find((x) => x.source === p.id);
          return <tr key={p.id}><td>{p.name}</td><td>{status(p)}</td><td>{p.capabilities.join(", ")}</td><td>{r?.last_ok?.toISOString().slice(0, 16).replace("T", " ") ?? "—"}</td><td>{r?.status === "failed" ? r.error : "—"}</td><td><a href={p.terms} rel="noopener noreferrer">link ↗</a></td></tr>;
        })}</Table>
      </Panel>
      <Panel title="Quality">
        <ul>
          <li>{q.scored} matches have a score; the rest record only the winner.</li>
          <li>{q.uncertain} players have an ambiguous nickname.</li>
          <li>{q.bios} players have a real name; {q.unconfirmed} Wikidata candidates are linked but not merged.</li>
        </ul>
      </Panel>
      <Panel title="Not covered">
        <ul>
          <li>Matches before February 2024, and any match that did not enter Valve's ranking data.</li>
          <li>Map scores, round data, player statistics, brackets, officially announced transfers. Awards only as far as Wikidata records them.</li>
          <li>HLTV and Liquipedia: their terms do not allow this use without approval.</li>
        </ul>
      </Panel>
      <Source>Coverage is partial by construction. Ambiguous identities stay flagged instead of being merged.</Source>
    </>
  );
}
