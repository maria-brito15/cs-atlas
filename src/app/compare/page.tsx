import Link from "next/link";
import { headToHeadPlayers, matches, playerBySlug, record, teamBySlug } from "../../lib/queries.ts";
import { str, type Search } from "../../lib/params.ts";
import { Picker } from "../components/Picker.tsx";
import { slugify } from "../../lib/text.ts";
import { Empty, MatchList, Panel, pct, Source, Table } from "../components/ui.tsx";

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
    const overall = (
      <Panel title="Overall record">
        <Table head={["", name(a), name(b)]}>
          <tr><th scope="row">Matches</th><td>{ra.played}</td><td>{rb.played}</td></tr>
          <tr><th scope="row">Win rate</th><td>{pct(ra.won, ra.played)}</td><td>{pct(rb.won, rb.played)}</td></tr>
          <tr><th scope="row">LAN wins</th><td>{ra.lan_won}</td><td>{rb.lan_won}</td></tr>
        </Table>
      </Panel>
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
      <h1>Compare</h1>
      <ul className="chips">{(["team", "player"] as const).map((t) => <li key={t}><Link href={`/compare?type=${t}`} aria-current={type === t ? "true" : undefined}>{t === "team" ? "Teams" : "Players"}</Link></li>)}</ul>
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
