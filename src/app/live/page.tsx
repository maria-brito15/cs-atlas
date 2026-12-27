import { matches } from "../../lib/queries.ts";
import { sql } from "../../lib/db.ts";
import { MatchList, Panel, Source } from "../components/ui.tsx";
import { AutoRefresh } from "../components/Client.tsx";

export const metadata = { title: "Live" };

export default async function Live() {
  const [running, upcoming, [last]] = await Promise.all([
    matches({ status: ["running"] }), matches({ status: ["scheduled"] }),
    sql`SELECT finished_at FROM sync_run WHERE source = 'pandascore' AND status = 'ok' ORDER BY id DESC LIMIT 1`,
  ]);
  return (
    <>
      <h1>Live matches</h1>
      <AutoRefresh seconds={60} />
      <Panel title="Now"><MatchList rows={running} empty={last ? "No match is reported as running." : "Live data is unavailable: the PandaScore integration is awaiting an API token. Round-by-round data is not offered by any connected source."} /></Panel>
      <Panel title="Scheduled"><MatchList rows={upcoming} empty="No scheduled matches in the connected sources." /></Panel>
      <Source>{last ? `Source: PandaScore. Last successful update ${last.finished_at.toISOString()}. Updates are periodic, not real time.` : "No live provider has synchronised yet."}</Source>
    </>
  );
}
