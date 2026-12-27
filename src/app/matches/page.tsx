import { matches, teamBySlug } from "../../lib/queries.ts";
import { Picker } from "../components/Picker.tsx";
import { date, page, str, type Search } from "../../lib/params.ts";
import { slugify } from "../../lib/text.ts";
import { SavedFilters } from "../components/Client.tsx";
import { Empty, MatchList, Pager, Panel, Source } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Matches" };

export default async function Matches({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const team = str(q.team), from = date(q.from), to = date(q.to), lan = str(q.lan) === "1", event = str(q.event), pg = page(q.page);
  const found = team ? await teamBySlug(slugify(team)) : null;
  const rows = team && !found ? [] : await matches({ team: found?.id, from, to, lan, event, page: pg });
  const params = activeParams({ team, from: from ?? "", to: to ?? "", lan: lan ? "1" : "", event });
  return (
    <>
      <h1>Match history</h1>
      <Filters path="/matches" active={Object.keys(params).length > 0} fields={[
        { name: "event", label: "Tournament (recent only)", value: event },
        { name: "from", label: "From", value: from ?? "", type: "date" },
        { name: "to", label: "To", value: to ?? "", type: "date" },
        { name: "lan", label: "Setting", value: lan ? "1" : "", options: [["", "All"], ["1", "LAN wins only"]] },
      ]}>
        <Picker key={team} name="team" label="Team" type="team" initial={found?.slug ?? ""} initialText={found?.name ?? team} />
      </Filters>
      <SavedFilters />
      <Panel title="Results">
        {team && !found ? <Empty>No team called “{team}”.</Empty> : <MatchList rows={rows} />}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
      <Source>Winners and lineups from Valve Regional Standings data; map scores are not published by that source. LAN is marked only where the source records a LAN win.</Source>
    </>
  );
}
