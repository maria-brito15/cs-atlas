import Link from "next/link";
import { players } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { Day, Empty, Flag, Pager, Panel, Table, TeamLink } from "../components/ui.tsx";

export const metadata = { title: "Players" };

export default async function Players({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const rows = await players(q, pg);
  return (
    <>
      <h1>Players</h1>
      <form className="filters"><label>Nickname or name<input name="q" defaultValue={q} maxLength={80} /></label><button>Filter</button></form>
      <Panel title="Most recently active first">
        {rows.length ? <Table head={["Player", "Name", "Country", "Last recorded team", "Last match"]}>{rows.map((p) => <tr key={p.slug}><td><Link href={`/players/${p.slug}`}>{p.nickname}</Link>{p.uncertain && <abbr title="This nickname may belong to more than one person"> ?</abbr>}</td><td>{p.real_name ?? "—"}</td><td><Flag country={p.country} /></td><td>{p.team ? <TeamLink slug={p.team_slug} name={p.team} /> : "—"}</td><td><Day d={p.last_seen} /></td></tr>)}</Table> : <Empty>No player matches.</Empty>}
        <Pager page={pg} count={rows.length} params={q ? { q } : ({} as Record<string, string>)} />
      </Panel>
    </>
  );
}
