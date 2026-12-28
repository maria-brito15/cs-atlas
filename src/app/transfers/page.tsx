import { moves, teamBySlug } from "../../lib/queries.ts";
import { date, page, str, type Search } from "../../lib/params.ts";
import { slugify } from "../../lib/text.ts";
import { Picker } from "../components/Picker.tsx";
import { PageHead, MOVES_NOTE, Moves, Pager, Panel, Source } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Roster moves" };

export default async function Transfers({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const pg = page(q.page), team = str(q.team), from = date(q.from), to = date(q.to);
  const found = team ? await teamBySlug(slugify(team)) : null;
  const rows = team && !found ? [] : await moves({ page: pg, team: found?.id, from, to });
  const params = activeParams({ team, from: from ?? "", to: to ?? "" });
  return (
    <>
      <PageHead eyebrow="Teams" title="Roster moves" lead="Players who changed teams, as observed in match lineups." />
      <Filters path="/transfers" active={Object.keys(params).length > 0} applied={params} fields={[{ name: "from", label: "From", value: from ?? "", type: "date" }, { name: "to", label: "To", value: to ?? "", type: "date" }]}>
        <Picker key={team} name="team" label="Team" type="team" initial={found?.slug ?? ""} initialText={found?.name ?? team} />
      </Filters>
      <Panel title="Newest first"><Moves rows={rows} /><Pager page={pg} count={rows.length} params={params} /></Panel>
      <Source>{MOVES_NOTE}</Source>
    </>
  );
}
