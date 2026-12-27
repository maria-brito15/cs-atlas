import { moves } from "../../lib/queries.ts";
import { page, type Search } from "../../lib/params.ts";
import { MOVES_NOTE, Moves, Pager, Panel, Source } from "../components/ui.tsx";

export const metadata = { title: "Roster moves" };

export default async function Transfers({ searchParams }: { searchParams: Search }) {
  const pg = page((await searchParams).page);
  const rows = await moves({ page: pg });
  return (
    <>
      <h1>Roster moves</h1>
      <Panel title="Newest first"><Moves rows={rows} /><Pager page={pg} count={rows.length} params={{}} /></Panel>
      <Source>{MOVES_NOTE}</Source>
    </>
  );
}
