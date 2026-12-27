import { countries, teams } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { Empty, Flag, Pager, Panel, Table, TeamLink } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Teams" };

export default async function Teams({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const country = str(sp.country), ranked = str(sp.ranked), sort = str(sp.sort);
  const [rows, nations] = await Promise.all([teams(q, pg, { country, ranked: ranked === "1", sort }), countries("team")]);
  const params = activeParams({ q, country, ranked, sort });
  return (
    <>
      <h1>Teams</h1>
      <Filters path="/teams" active={Object.keys(params).length > 0} fields={[
        { name: "q", label: "Name", value: q },
        { name: "country", label: "Country", value: country, options: [["", "All"], ...nations] },
        { name: "ranked", label: "Show", value: ranked, options: [["", "All teams"], ["1", "Ranked only"]] },
        { name: "sort", label: "Order by", value: sort, options: [["", "World ranking"], ["played", "Most matches"], ["name", "Name"]] },
      ]} />
      <Panel title="Results">
        {rows.length ? <Table head={["Rank", "Team", "Country", "Matches recorded"]}>{rows.map((t) => <tr key={t.slug}><td className="rank">{t.position ?? "—"}</td><td><TeamLink slug={t.slug} name={t.name} /></td><td><Flag country={t.country} /></td><td>{t.played}</td></tr>)}</Table> : <Empty>No team matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
    </>
  );
}
