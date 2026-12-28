import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { tournaments } from "../../lib/tournaments.ts";
import { like, str, type Search } from "../../lib/params.ts";
import { PageHead, Empty, Panel } from "../components/ui.tsx";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Search }) {
  const q = str((await searchParams).q);
  const groups = q.length < 2 ? [] : await Promise.all([
    sql`SELECT '/teams/' || slug href, name label FROM team WHERE name ILIKE ${like(q)} ORDER BY similarity(name, ${q}) DESC, id LIMIT 20`.then((r) => ["Teams", r] as const),
    sql`SELECT '/players/' || slug href, nickname || coalesce(' — ' || real_name, '') label FROM player WHERE nickname ILIKE ${like(q)} OR real_name ILIKE ${like(q)} ORDER BY similarity(nickname, ${q}) DESC, id LIMIT 20`.then((r) => ["Players", r] as const),
    sql`SELECT '/organizations/' || slug href, name label FROM organization WHERE name ILIKE ${like(q)} ORDER BY similarity(name, ${q}) DESC, id LIMIT 20`.then((r) => ["Organizations", r] as const),
    sql`SELECT '/events/' || slug href, name label FROM event WHERE name ILIKE ${like(q)} ORDER BY starts_on DESC NULLS LAST LIMIT 20`.then(async (r) => {
      const seen = (await tournaments()).filter((t) => t.name.toLowerCase().includes(q.toLowerCase())).map((t) => ({ href: `/events/${t.slug}`, label: t.name }));
      return ["Events", [...seen, ...r.filter((x) => !seen.some((s) => s.href === x.href))].slice(0, 20)] as const;
    }),
  ]);
  return (
    <>
      <PageHead title="Search" lead="Teams, players, organizations and events." />
      <form className="filters"><label>Query<input name="q" type="search" defaultValue={q} maxLength={80} /></label><button>Search</button></form>
      {q.length < 2 ? <Empty>Type at least two characters.</Empty> : (
        <div className="grid">{groups.map(([title, rows]) => <Panel key={title} title={title}>{rows.length ? <ul className="list">{rows.map((r) => <li key={r.href}><Link href={r.href}>{r.label}</Link></li>)}</ul> : <Empty>No results.</Empty>}</Panel>)}</div>
      )}
    </>
  );
}
