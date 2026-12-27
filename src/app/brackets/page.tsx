import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { today } from "../../lib/dates.ts";
import { Day, Empty, PageHead, Panel, Source, Table } from "../components/ui.tsx";

export const metadata = { title: "Brackets" };

export default async function Brackets() {
  const rows = await sql`SELECT s.ps_id, s.league, s.serie, s.name, s.starts_at FROM stage s
    WHERE EXISTS (SELECT 1 FROM bracket_link b WHERE b.stage_id = s.ps_id) ORDER BY s.starts_at DESC NULLS LAST LIMIT 100`;
  return (
    <>
      <PageHead title="Brackets" lead={<span>Who plays whom, and where each result leads.</span>} />
      <Panel title="Newest first">
        {rows.length ? <Table head={["Tournament", "Stage", "Starts"]}>{rows.map((r) => <tr key={r.ps_id}><td><Link href={`/brackets/${r.ps_id}`}>{r.league} {r.serie}</Link></td><td>{r.name}</td><td><Day d={r.starts_at && today(r.starts_at)} /></td></tr>)}</Table> : <Empty>No bracket imported yet: run pnpm sync pandascore.</Empty>}
      </Panel>
      <Source>Brackets as published by PandaScore, for tournaments that had matches to play at the time of a sync.</Source>
    </>
  );
}
