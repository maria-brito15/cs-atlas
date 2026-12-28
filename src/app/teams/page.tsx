import Link from "next/link";
import { countries, teams } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { flag } from "../../lib/identity.ts";
import { Badge, PageHead, Pager, pct, Source } from "../components/ui.tsx";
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
      <PageHead eyebrow="Directory" title="Teams" lead="World rank and movement from the latest Valve standings; records from recorded matches."><Link className="button" href="/compare?type=team">Compare two teams</Link></PageHead>
      <Filters path="/teams" active={Object.keys(params).length > 0} applied={params} fields={[
        { name: "q", label: "Name", value: q },
        { name: "country", label: "Country", value: country, options: [["", "All"], ...nations] },
        { name: "ranked", label: "Show", value: ranked, options: [["", "All teams"], ["1", "Ranked only"]] },
        { name: "sort", label: "Order by", value: sort, options: [["", "World ranking"], ["played", "Most matches"], ["name", "Name"]] },
      ]} />
      {rows.length ? (
        <>
          <p className="count" role="status">Showing {(pg - 1) * 50 + 1}–{(pg - 1) * 50 + rows.length}{sort === "name" ? ", by name" : sort === "played" ? ", most matches first" : ", by world rank"}</p>
          <ul className="ranked">{rows.map((t) => {
            const move = t.position == null || t.previous == null ? 0 : t.previous - t.position;
            return (
              <li key={t.slug}>
                <Link href={`/teams/${t.slug}`}>
                  <span className="pos">{t.position ? `#${t.position}` : "—"}{move !== 0 && <small className={move > 0 ? "up" : "down"}>{move > 0 ? "▲" : "▼"} {Math.abs(move)}</small>}</span>
                  <Badge name={t.name} size="lg" />
                  <span className="who"><b>{t.name}</b><small>{[t.country && `${flag(t.country)} ${t.country}`, t.roster?.join(", ")].filter(Boolean).join(" · ") || "Not in the latest ranking"}</small></span>
                  <span className="num">{pct(t.won, t.played)}<small>win rate</small></span>
                  <span className="num extra">{t.played}<small>matches recorded</small></span>
                </Link>
              </li>
            );
          })}</ul>
        </>
      ) : <div className="state"><p>No team matches these filters.</p><Link className="button" href="/teams">Show all teams</Link></div>}
      <Pager page={pg} count={rows.length} params={params} />
      <Source>Names under a ranked team are the roster published with that ranking.</Source>
    </>
  );
}
