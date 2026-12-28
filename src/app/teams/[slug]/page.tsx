import { MajorTable, Performance, SectionNav } from "../../components/Insights.tsx";
import { lineupCards, majorRuns, range, splits, teamMaps, teamTitles } from "../../../lib/insights.ts";
import { today } from "../../../lib/dates.ts";
import { Elsewhere } from "../../components/Elsewhere.tsx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { matches, moves, record, teamBySlug, teamRankHistory, teamRoster } from "../../../lib/queries.ts";
import { approxDate } from "../../../lib/text.ts";
import { page, type Search } from "../../../lib/params.ts";
import { Day, Empty, Flag, Form, More, MOVES_NOTE, MatchList, Moves, Pager, Panel, Profile, Source, Stat, Table, TeamLink, pct } from "../../components/ui.tsx";
import { PlayerCard, type CardPlayer } from "../../components/PlayerCard.tsx";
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
  const sp = await searchParams;
  const pg = page(sp.page);
  const period = range(sp.range);
  const [org] = team.organization_id ? await sql`SELECT slug, name FROM organization WHERE id = ${team.organization_id}` : [];
  const [rec, roster, history, games, prizes, former, links, [latest], transfers] = await Promise.all([
    record({ team: team.id }), teamRoster(team.id), teamRankHistory(team.id), matches({ team: team.id, page: pg }),
    sql`SELECT count(*)::int n, coalesce(sum(usd), 0)::float total FROM team_prize WHERE team_id = ${team.id}`,
    sql`SELECT t.slug, t.name, f.seen_on FROM team_former f JOIN team t ON t.id = f.former_id WHERE f.team_id = ${team.id} ORDER BY f.seen_on DESC`,
    sql`SELECT url, confidence FROM external_id WHERE entity_type = 'team' AND entity_id = ${team.id}`,
    sql`SELECT max(played_on) d FROM match WHERE ${team.id} IN (team_a, team_b)`,
    moves({ team: team.id, limit: 20 }),
  ]);
  const [perf, majors, titles, mapRecord, lineup] = await Promise.all([
    splits({ team: team.id }, period), majorRuns({ team: team.id }), teamTitles(team.name), teamMaps(team.id), latest.d ? lineupCards(team.id, latest.d) : [],
  ]);
  const [{ d: published }] = await sql`SELECT max(as_of) d FROM ranking_entry WHERE region = 'global'`;
  const [ownArticle] = await sql`SELECT 1 FROM profile WHERE entity_type = 'team' AND entity_id = ${team.id} AND summary IS NOT NULL`;
  const now = history.at(-1);
  const form = pg === 1 ? games.slice(0, 10).reverse() : [];
  const recent = roster.filter((p) => p.last_seen === latest.d);
  const past = roster.filter((p) => p.last_seen !== latest.d);
  const rows = (list: readonly (typeof roster)[number][]) => <Table head={["Player", "First seen", "Last seen", "Matches"]}>{list.map((p) => <tr key={p.slug}><td><Link href={`/players/${p.slug}`}>{p.nickname}</Link></td><td><Day d={p.first_seen} /></td><td><Day d={p.last_seen} /></td><td>{p.played}</td></tr>)}</Table>;
  const timeline = (await profile("team", team.slug))?.items ?? [];
  const rank = now && now.as_of === published ? now : null;
  return (
    <>
      <Profile eyebrow={rank ? `Team · #${rank.position} in the world` : "Team"} title={team.name} badgeName={team.name} facts={<>
        {team.country && <Flag country={team.country} />}
        {team.founded && <span>Founded {approxDate(team.founded)}</span>}
        {team.dissolved && <span>Dissolved {approxDate(team.dissolved)}</span>}
        {latest.d && <span>Last match <Day d={latest.d} inline /></span>}
        {team.website && <a href={team.website} rel="noopener noreferrer">Official site ↗</a>}
        {org && <span>Organization: <Link href={`/organizations/${org.slug}`}>{org.name}</Link> ({team.org_link === "same-name" ? "matched by name" : "matched by squad naming"})</span>}
      </>}>
        <FollowButton kind="team" slug={team.slug} name={team.name} />
        <Link className="button" href={`/compare?type=team&a=${team.slug}`}>Compare</Link>
      </Profile>
      <dl className="stats">
        <Stat label="World rank" value={rank ? `#${rank.position}` : "—"} hint={rank ? `${rank.points} points, Valve` : "not in the latest ranking"} />
        <Stat label="Win rate" value={pct(rec.won, rec.played)} hint={`${rec.won} of ${rec.played} recorded matches`} />
        <Stat label="LAN wins" value={rec.lan_won} hint="played in person" />
        <Stat label="Titles listed" value={titles.length} hint="Majors and Esports World Cup" />
        <Stat label="Prize money" value={prizes[0].n ? `$${Math.round(prizes[0].total).toLocaleString("en-US")}` : "—"} hint={`${prizes[0].n} entries in Valve's data`} />
      </dl>
      <SectionNav items={[["roster", "Roster"], ["achievements", "Achievements"], ["performance", "Performance"], ["ranking", "Ranking"], ["matches", "Matches"], ["more", "About and links"]]} />

      <section id="roster" aria-labelledby="roster-title">
        <div className="sectionhead"><div><h2 id="roster-title">Latest recorded lineup</h2>{latest.d && <p>As seen in the match of <Day d={latest.d} inline />. It may not be the roster today.</p>}</div></div>
        {lineup.length > 0 ? (
          <ul className="roster">
            {lineup.map((p) => {
              const r = roster.find((x) => x.slug === p.slug);
              return <li key={p.slug}><PlayerCard p={{ ...p, played: 0, won: 0, team: null } as CardPlayer} note="" figure={r ? <><span><strong>{r.played}</strong> matches</span><span>since {r.first_seen.slice(0, 4)}</span></> : null} /></li>;
            })}
          </ul>
        ) : <Empty>No lineup recorded.</Empty>}
      </section>
      {form.length > 0 && (
        <Panel title="Recent form">
          <Form games={form} team={() => team.id} />
          <p className="source">Last {form.length} recorded matches, oldest to newest.</p>
        </Panel>
      )}

      <div className="grid" id="achievements">
        <Panel title="Titles in the champion lists">
          {titles.length ? <ul className="list">{titles.map((t) => <li key={`${t.series}-${t.event}`}><span className="medal gold">{t.series === "Major" ? "Major" : "EWC"}</span><div>{t.event}<small>{t.year}{t.result && ` · final ${t.result}`}</small></div></li>)}</ul> : <Empty>No Major or Esports World Cup title listed under this name.</Empty>}
          <Source>Covers Valve Majors and the Esports World Cup (2003–2012) only.</Source>
        </Panel>
        <Panel title="Majors since 2024"><MajorTable runs={majors} team /></Panel>
      </div>

      <Performance data={perf} range={period} />
      {mapRecord.length > 0 && (
        <Panel title="Maps at recorded Majors">
          <Table head={["Map", "Played", "Won", "Win rate", "Rounds"]}>{mapRecord.map((m) => <tr key={m.map}><td>{m.map}</td><td>{m.played}</td><td>{m.won}</td><td>{pct(m.won, m.played)}</td><td>{m.rounds_for}–{m.rounds_against}</td></tr>)}</Table>
          <p className="source"><span className="unofficial">Unofficial</span> Round scores from Wikipedia; other events have none.</p>
        </Panel>
      )}
      <Panel title="World ranking history" id="ranking">{history.length ? <RankChart points={history} /> : <Empty>Never listed in the imported global rankings.</Empty>}</Panel>

      <Panel title="Matches" id="matches"><MatchList rows={games} /><Pager page={pg} count={games.length} params={{ range: period }} /></Panel>

      <More title="Roster history and moves">
        <h3>Players in the latest match</h3>{recent.length ? rows(recent) : <Empty>No lineup recorded.</Empty>}
        <h3>Other players recorded</h3>{past.length ? rows(past) : <Empty>None recorded.</Empty>}
        <h3>Observed moves</h3><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source>
        {former.length > 0 && <><h3>Earlier listed as (same lineup)</h3><ul className="chips">{former.map((f) => <li key={f.slug}><TeamLink slug={f.slug} name={f.name} /></li>)}</ul></>}
      </More>
      <More title="Timeline"><Timeline items={timeline} limit={20} /></More>

      <div id="more">
        <About type="team" id={team.id} written={teamSummary({ name: team.name, played: rec.played, won: rec.won, lanWon: rec.lan_won, rank: now && now.as_of === published ? now.position : null, lineup: recent.map((p) => p.nickname) })} />
        {org && !ownArticle && <About type="organization" id={team.organization_id} />}
        <Elsewhere kind="team" query={team.name} />
      </div>
      <Source>Records cover only matches that entered Valve's ranking data (from February 2024), not the team's whole career. {links.map((l) => <a key={l.url} href={l.url} rel="noopener noreferrer">Wikidata ({l.confidence === "name-only" ? "matched by name only" : l.confidence}) ↗ </a>)}</Source>
    </>
  );
}
