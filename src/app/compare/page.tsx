import Link from "next/link";
import { headToHeadPlayers, matches, playerBySlug, record, teamBySlug } from "../../lib/queries.ts";
import { str, type Search } from "../../lib/params.ts";
import { Picker } from "../components/Picker.tsx";
import { slugify } from "../../lib/text.ts";
import { Badge, Empty, MatchList, PageHead, Panel, pct, Source } from "../components/ui.tsx";
import { majorTitles } from "../../lib/insights.ts";
import { sql } from "../../lib/db.ts";

export const metadata = { title: "Compare" };

export default async function Compare({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const type = str(sp.type) === "player" ? "player" : "team";
  const [qa, qb] = [str(sp.a), str(sp.b)];
  const find = type === "team" ? teamBySlug : playerBySlug;
  const [a, b] = await Promise.all([qa ? find(slugify(qa)) : null, qb ? find(slugify(qb)) : null]);

  let result = <Empty>Enter two {type}s (for example {type === "team" ? "furia and vitality" : "kscerato and zywoo"}).</Empty>;
  if ((qa && !a) || (qb && !b)) result = <Empty>No {type} found for “{a ? qb : qa}”.</Empty>;
  else if (a && b && a.id === b.id) result = <Empty>Pick two different {type}s.</Empty>;
  else if (a && b) {
    const name = (x: typeof a) => (type === "team" ? x.name : x.nickname) as string;
    const key = type === "team" ? "team" : "player";
    const [ra, rb] = await Promise.all([record({ [key]: a.id }), record({ [key]: b.id })]);
    // [label, value used to size the bar, shown text, basis]
    type Metric = [string, number, string, string];
    const metrics = async (x: typeof a, r: typeof ra): Promise<Metric[]> => {
      const base: Metric[] = [
        ["Win rate", r.played ? r.won / r.played : 0, pct(r.won, r.played), `${r.won} of ${r.played}`],
        ["Matches", r.played, String(r.played), "recorded"],
        ["LAN wins", r.lan_won, String(r.lan_won), "in person"],
      ];
      if (type === "team") {
        const [row] = await sql`SELECT min(position)::int position, max(points)::int points FROM ranking_entry WHERE team_id = ${x.id} AND region = 'global'
          AND as_of = (SELECT max(as_of) FROM ranking_entry WHERE region = 'global')`;
        return [...base, ["Ranking points", row.points ?? 0, row.points ? String(row.points) : "—", row.position ? `#${row.position} in the world` : "not ranked"]];
      }
      const titles = await majorTitles(x.id);
      return [...base, ["Major titles", titles.length, String(titles.length), titles.map((t) => t.year).join(", ") || "none listed"]];
    };
    const [ma, mb] = await Promise.all([metrics(a, ra), metrics(b, rb)]);
    const identity = (x: typeof a) => <Link className="contender" href={`/${key}s/${x.slug}`}><Badge name={name(x)} size="lg" person={type === "player"} photo={x.photo_url} /><b>{name(x)}</b>{x.country && <small>{x.country}</small>}</Link>;
    const overall = (
      <>
        <section className="matchhero" aria-label="Compared">
          <div className="board">{identity(a)}<div className="middle"><strong>VS</strong></div>{identity(b)}</div>
        </section>
        <Panel title="Side by side">
          <ul className="vsrow">{ma.map(([label, va, ta, ha], i) => {
            const [, vb, tb, hb] = mb[i];
            const max = Math.max(va, vb) || 1;
            return (
              <li key={label}>
                <span className={va > vb ? "val lead" : "val"}>{ta}<small>{ha}</small></span><span className="label">{label}</span><span className={vb > va ? "val lead" : "val"}>{tb}<small>{hb}</small></span>
                <span className="vsbar" aria-hidden="true"><i><span style={{ width: `${(va / max) * 100}%` }} /></i><i><span style={{ width: `${(vb / max) * 100}%` }} /></i></span>
              </li>
            );
          })}</ul>
          <Source>All records, against any opponent.</Source>
        </Panel>
      </>
    );
    if (type === "team") {
      const games = await matches({ team: a.id, opponent: b.id, limit: 200 });
      const aw = games.filter((g) => g.winner === a.id).length;
      result = <>{overall}<Panel title={`Head to head: ${aw} – ${games.length - aw}`}><MatchList rows={games} empty="These teams have no recorded meeting." /></Panel></>;
    } else {
      const h = await headToHeadPlayers(a.id, b.id);
      const vs = h.find((x) => !x.together), withEach = h.find((x) => x.together);
      result = <>{overall}<Panel title="Shared matches">
        <p>As opponents: {vs ? `${vs.played} matches, ${name(a)} ${vs.a_won} – ${vs.played - vs.a_won} ${name(b)}` : "none recorded"}.</p>
        <p>As teammates: {withEach ? `${withEach.played} matches, ${withEach.a_won} won` : "none recorded"}.</p>
      </Panel></>;
    }
  }
  return (
    <>
      <PageHead eyebrow="Analyse" title="Compare" lead="Two teams or two players, side by side, with their direct meetings." />
      <nav className="tabs" aria-label="What to compare">{(["team", "player"] as const).map((t) => <Link key={t} href={`/compare?type=${t}`} aria-current={type === t ? "page" : undefined}>{t === "team" ? "Teams" : "Players"}</Link>)}</nav>
      <form className="filters">
        <input type="hidden" name="type" value={type} />
        {([["a", "First", qa, a], ["b", "Second", qb, b]] as const).map(([key, label, typed, found]) => (
          <Picker key={`${type}-${key}-${typed}`} name={key} label={label} type={type} initial={found?.slug ?? ""} initialText={(found && (found.name ?? found.nickname)) ?? typed} />
        ))}
        <button>Compare</button>
      </form>
      {result}
      <Source>Computed from recorded matches only. Use the name as it appears in the <Link href={type === "team" ? "/teams" : "/players"}>directory</Link>.</Source>
    </>
  );
}
