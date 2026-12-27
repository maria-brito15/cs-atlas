import { matches, teamBySlug } from "../../lib/queries.ts";
import { date, page, str, type Search } from "../../lib/params.ts";
import { slugify } from "../../lib/text.ts";
import { SavedFilters } from "../components/Client.tsx";
import { Empty, MatchList, Pager, Panel, Source } from "../components/ui.tsx";

export const metadata = { title: "Matches" };

export default async function Matches({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const team = str(q.team), from = date(q.from), to = date(q.to), lan = str(q.lan) === "1", pg = page(q.page);
  const found = team ? await teamBySlug(slugify(team)) : null;
  const rows = team && !found ? [] : await matches({ team: found?.id, from, to, lan, page: pg });
  const params = Object.fromEntries(Object.entries({ team, from: from ?? "", to: to ?? "", lan: lan ? "1" : "" }).filter(([, v]) => v));
  return (
    <>
      <h1>Match history</h1>
      <form className="filters">
        <label>Team<input name="team" defaultValue={team} maxLength={80} /></label>
        <label>From<input type="date" name="from" defaultValue={from ?? ""} /></label>
        <label>To<input type="date" name="to" defaultValue={to ?? ""} /></label>
        <label>LAN wins only<select name="lan" defaultValue={lan ? "1" : ""}><option value="">No</option><option value="1">Yes</option></select></label>
        <button>Filter</button>
      </form>
      <SavedFilters />
      <Panel title="Results">
        {team && !found ? <Empty>No team called “{team}”.</Empty> : <MatchList rows={rows} />}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
      <Source>Winners and lineups from Valve Regional Standings data; map scores are not published by that source. LAN is marked only where the source records a LAN win.</Source>
    </>
  );
}
