import { teams } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { Empty, Flag, Pager, Panel, Table, TeamLink } from "../components/ui.tsx";

export const metadata = { title: "Teams" };

export default async function Teams({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const rows = await teams(q, pg);
  return (
    <>
      <h1>Teams</h1>
      <form className="filters"><label>Name<input name="q" defaultValue={q} maxLength={80} /></label><button>Filter</button></form>
      <Panel title="Ranked first, then alphabetical">
        {rows.length ? <Table head={["Rank", "Team", "Country", "Matches recorded"]}>{rows.map((t) => <tr key={t.slug}><td className="rank">{t.position ?? "—"}</td><td><TeamLink slug={t.slug} name={t.name} /></td><td><Flag country={t.country} /></td><td>{t.played}</td></tr>)}</Table> : <Empty>No team matches.</Empty>}
        <Pager page={pg} count={rows.length} params={q ? { q } : ({} as Record<string, string>)} />
      </Panel>
    </>
  );
}
