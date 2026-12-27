import { Elsewhere } from "../../components/Elsewhere.tsx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { matches, moves, record, teamBySlug, teamRankHistory, teamRoster } from "../../../lib/queries.ts";
import { approxDate } from "../../../lib/text.ts";
import { page, type Search } from "../../../lib/params.ts";
import { Day, Empty, Flag, MOVES_NOTE, MatchList, Moves, PageHead, Pager, Panel, Source, Stat, Table, TeamLink, pct } from "../../components/ui.tsx";
import { RankChart } from "../../components/RankChart.tsx";
import { Timeline } from "../../components/Timeline.tsx";
import { profile } from "../../../lib/timeline.ts";
import { About } from "../../components/About.tsx";
import { teamSummary } from "../../../lib/summary.ts";
import { FollowButton } from "../../components/Client.tsx";

type Props = { params: Promise<{ slug: string }>; searchParams: Search };
export async function generateMetadata({ params }: Props) {
  const t = await teamBySlug((await params).slug);
  return { title: t?.name ?? "Not found" };
}

export default async function Team({ params, searchParams }: Props) {
  const team = await teamBySlug((await params).slug);
  if (!team) notFound();
  const pg = page((await searchParams).page);
  const [org] = team.organization_id ? await sql`SELECT slug, name FROM organization WHERE id = ${team.organization_id}` : [];
  const [rec, roster, history, games, prizes, former, links, [latest], transfers] = await Promise.all([
    record({ team: team.id }), teamRoster(team.id), teamRankHistory(team.id), matches({ team: team.id, page: pg }),
    sql`SELECT count(*)::int n, coalesce(sum(usd), 0)::float total FROM team_prize WHERE team_id = ${team.id}`,
    sql`SELECT t.slug, t.name, f.seen_on FROM team_former f JOIN team t ON t.id = f.former_id WHERE f.team_id = ${team.id} ORDER BY f.seen_on DESC`,
    sql`SELECT url, confidence FROM external_id WHERE entity_type = 'team' AND entity_id = ${team.id}`,
    sql`SELECT max(played_on) d FROM match WHERE ${team.id} IN (team_a, team_b)`,
    moves({ team: team.id, limit: 20 }),
  ]);
  const [{ d: published }] = await sql`SELECT max(as_of) d FROM ranking_entry WHERE region = 'global'`;
  const [ownArticle] = await sql`SELECT 1 FROM profile WHERE entity_type = 'team' AND entity_id = ${team.id} AND summary IS NOT NULL`;
  const now = history.at(-1);
  const form = pg === 1 ? games.slice(0, 10).reverse() : [];
  const recent = roster.filter((p) => p.last_seen === latest.d);
  const past = roster.filter((p) => p.last_seen !== latest.d);
  const rows = (list: readonly (typeof roster)[number][]) => <Table head={["Player", "First seen", "Last seen", "Matches"]}>{list.map((p) => <tr key={p.slug}><td><Link href={`/players/${p.slug}`}>{p.nickname}</Link></td><td><Day d={p.first_seen} /></td><td><Day d={p.last_seen} /></td><td>{p.played}</td></tr>)}</Table>;
  return (
    <>
      <PageHead title={team.name} badgeName={team.name} lead={<>
        {team.country && <Flag country={team.country} />}
        {team.founded && <span>Founded {approxDate(team.founded)}</span>}
        {team.dissolved && <span>Dissolved {approxDate(team.dissolved)}</span>}
        {team.website && <a href={team.website} rel="noopener noreferrer">Official site ↗</a>}
        {org && <span>Organization: <Link href={`/organizations/${org.slug}`}>{org.name}</Link> ({team.org_link === "same-name" ? "matched by name" : "matched by squad naming"})</span>}
      </>}>
        <FollowButton kind="team" slug={team.slug} name={team.name} />
        <Link className="button" href={`/compare?type=team&a=${team.slug}`}>Compare</Link>
      </PageHead>
      <dl className="stats">
        <Stat label="Matches" value={rec.played} /><Stat label="Won" value={rec.won} /><Stat label="Win rate" value={pct(rec.won, rec.played)} />
        <Stat label="LAN wins" value={rec.lan_won} />
        <Stat label="World rank" value={now && now.as_of === published ? `#${now.position}` : "—"} hint={now && now.as_of === published ? `${now.points} points` : "not in the latest ranking"} />
        <Stat label={`Prize entries (${prizes[0].n})`} value={prizes[0].n ? `$${Math.round(prizes[0].total).toLocaleString("en-US")}` : "—"} />
      </dl>
      <Elsewhere kind="team" query={team.name} />
      <Panel title="Timeline"><Timeline items={(await profile("team", team.slug))?.items ?? []} limit={20} /></Panel>
      <About type="team" id={team.id} written={teamSummary({ name: team.name, played: rec.played, won: rec.won, lanWon: rec.lan_won, rank: now && now.as_of === published ? now.position : null, lineup: recent.map((p) => p.nickname) })} />
      {org && !ownArticle && <About type="organization" id={team.organization_id} />}
      {form.length > 0 && (
        <Panel title="Recent form · oldest to newest">
          <div className="form">{form.map((g) => { const win = g.winner === team.id; const other = g.team_a === team.id ? g.b_name : g.a_name; return <Link key={g.id} href={`/matches/${g.id}`} className={win ? "w" : "l"} title={`${win ? "Won" : "Lost"} vs ${other}, ${g.played_on}`} aria-label={`${win ? "Won" : "Lost"} vs ${other}`}>{win ? "W" : "L"}</Link>; })}</div>
          <p className="source">Last match <Day d={latest.d} inline /></p>
        </Panel>
      )}
      <Panel title="World ranking history">{history.length ? <RankChart points={history} /> : <Empty>Never listed in the imported global rankings.</Empty>}</Panel>
      <div className="grid">
        <Panel title="Lineup in latest recorded match">{recent.length ? rows(recent) : <Empty>No lineup recorded.</Empty>}</Panel>
        <Panel title="Other players recorded">{past.length ? rows(past) : <Empty>None recorded.</Empty>}</Panel>
      </div>
      {former.length > 0 && <Panel title="Earlier listed as (same lineup)"><ul className="chips">{former.map((f) => <li key={f.slug}><TeamLink slug={f.slug} name={f.name} /></li>)}</ul></Panel>}
      <Panel title="Roster moves"><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source></Panel>
      <Panel title="Matches"><MatchList rows={games} /><Pager page={pg} count={games.length} params={{}} /></Panel>
      <Source>Records cover only matches that entered Valve's ranking data (from February 2024), not the team's whole career. {links.map((l) => <a key={l.url} href={l.url} rel="noopener noreferrer">Wikidata ({l.confidence === "name-only" ? "matched by name only" : l.confidence}) ↗ </a>)}</Source>
    </>
  );
}
