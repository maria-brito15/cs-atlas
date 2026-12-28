import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { sql } from "../../lib/db.ts";
import { basicAuthOk } from "../../lib/auth.ts";
import { PageHead, Empty, Panel, Table } from "../components/ui.tsx";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function Admin() {
  // checked again here so the page never depends on the proxy matcher alone
  const token = process.env.ADMIN_TOKEN;
  if (!token || token.length < 12 || !basicAuthOk((await headers()).get("authorization"), token)) notFound();
  const messages = await sql`SELECT kind, message, contact, sent_at FROM feedback ORDER BY id DESC LIMIT 200`;
  const [runs, candidates, former, [dup]] = await Promise.all([
    sql`SELECT source, started_at, finished_at, status, stats, error FROM sync_run ORDER BY id DESC LIMIT 40`,
    sql`SELECT p.slug, p.nickname, x.url FROM external_id x JOIN player p ON p.id = x.entity_id WHERE x.entity_type = 'player' AND x.confidence = 'unconfirmed' ORDER BY p.last_seen DESC NULLS LAST LIMIT 100`,
    sql`SELECT a.name, b.name was, f.seen_on FROM team_former f JOIN team a ON a.id = f.team_id JOIN team b ON b.id = f.former_id ORDER BY f.seen_on DESC LIMIT 50`,
    sql`SELECT count(*)::int groups FROM (SELECT 1 FROM match GROUP BY played_on, team_a, team_b, winner HAVING count(*) > 1) x`,
  ]);
  return (
    <>
      <PageHead title="Admin (read only)" />
      <Panel title="Feedback received">{messages.length ? <Table head={["When", "About", "Message", "Contact"]}>{messages.map((m, i) => <tr key={i}><td>{m.sent_at.toISOString().slice(0, 16).replace("T", " ")}</td><td>{m.kind}</td><td style={{ whiteSpace: "pre-wrap" }}>{m.message}</td><td>{m.contact ?? "—"}</td></tr>)}</Table> : <Empty>No message yet.</Empty>}</Panel>
      <Panel title="Sync runs"><Table head={["Source", "Started", "Seconds", "Status", "Result"]}>{runs.map((r, i) => <tr key={i}><td>{r.source}</td><td>{r.started_at.toISOString().slice(0, 19).replace("T", " ")}</td><td>{r.finished_at ? Math.round((r.finished_at - r.started_at) / 1000) : "—"}</td><td>{r.status}</td><td>{r.error ?? JSON.stringify(r.stats)}</td></tr>)}</Table></Panel>
      <Panel title="Possible duplicates"><p>{dup.groups} groups share date, teams and winner. Some are real rematches.</p></Panel>
      <Panel title="Identity links awaiting review">{candidates.length ? <ul>{candidates.map((c) => <li key={c.url + c.slug}><Link href={`/players/${c.slug}`}>{c.nickname}</Link> → <a href={c.url} rel="noopener noreferrer">{c.url.split("/").pop()}</a></li>)}</ul> : <Empty>None.</Empty>}</Panel>
      <Panel title="Lineups relabelled by the source">{former.length ? <ul>{former.map((f) => <li key={`${f.name}-${f.was}`}>{f.seen_on}: {f.was} → {f.name}</li>)}</ul> : <Empty>None.</Empty>}</Panel>
    </>
  );
}
