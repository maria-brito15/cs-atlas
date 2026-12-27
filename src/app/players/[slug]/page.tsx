import { Equipment, MajorTable, Performance, SectionNav } from "../../components/Insights.tsx";
import { majorRuns, mvpAwards, range, splits, majorTitles } from "../../../lib/insights.ts";
import { today } from "../../../lib/dates.ts";
import { Elsewhere } from "../../components/Elsewhere.tsx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "../../../lib/db.ts";
import { awards, matches, moves, playerBySlug, playerByYear, playerStints, record, teammates } from "../../../lib/queries.ts";
import { parts } from "../../../lib/dates.ts";
import { page, type Search } from "../../../lib/params.ts";
import { Timeline } from "../../components/Timeline.tsx";
import { profile } from "../../../lib/timeline.ts";
import { About } from "../../components/About.tsx";
import { playerSummary } from "../../../lib/summary.ts";
import { FollowButton } from "../../components/Client.tsx";
import { Awards, Day, Empty, Flag, MOVES_NOTE, MatchList, Moves, PageHead, Pager, Panel, Source, Stat, Table, TeamLink, pct } from "../../components/ui.tsx";

type Props = { params: Promise<{ slug: string }>; searchParams: Search };
export async function generateMetadata({ params }: Props) {
  const p = await playerBySlug((await params).slug);
  return { title: p?.nickname ?? "Not found" };
}

export default async function Player({ params, searchParams }: Props) {
  const p = await playerBySlug((await params).slug);
  if (!p) notFound();
  const sp = await searchParams;
  const pg = page(sp.page);
  const period = range(sp.range);
  const [rec, stints, years, mates, games, declared, links, transfers, honours] = await Promise.all([
    record({ player: p.id }), playerStints(p.id), playerByYear(p.id), teammates(p.id), matches({ player: p.id, page: pg }),
    sql`SELECT d.team_name, d.started, d.ended, t.slug FROM declared_membership d LEFT JOIN team t ON t.id = d.team_id WHERE d.player_id = ${p.id} ORDER BY d.started DESC NULLS LAST`,
    sql`SELECT url, confidence FROM external_id WHERE source = 'wikidata' AND entity_type = 'player' AND entity_id = ${p.id}`,
    moves({ player: p.id }), awards("player", p.id),
  ]);
  const [perf, majors, mvps, titles] = await Promise.all([splits({ player: p.id }, period), majorRuns({ player: p.id }), mvpAwards(p.nickname), majorTitles(p.id)]);
  const hltv = await sql`SELECT external_id q FROM external_id WHERE source = 'hltv' AND entity_type = 'player' AND entity_id = ${p.id} LIMIT 1`;
  const age = p.birth_date && !p.birth_date.endsWith("-01-01") ? Math.floor((Date.parse(today()) - Date.parse(p.birth_date)) / 31_557_600_000) : null;
  return (
    <>
      <PageHead title={p.nickname} badgeName={p.nickname} person photo={p.photo_url} lead={<>
        {!p.real_name && !p.country && !p.birth_date && <span>No verified biography</span>}
        {p.real_name && <span>{p.real_name}</span>}
        {p.country && <Flag country={p.country} />}
        {p.birth_date && <span>Born {p.birth_date.endsWith("-01-01") ? p.birth_date.slice(0, 4) : parts(p.birth_date).full}{age !== null && ` (${age})`}</span>}
        {stints[0] && <span>Last played for <Link href={`/teams/${stints[0].slug}`}>{stints[0].name}</Link></span>}
        {stints[0] && <span>Last match <Day d={stints[0].last_seen} inline /></span>}
      </>}>
        <FollowButton kind="player" slug={p.slug} name={p.nickname} />
        <Link className="button" href={`/compare?type=player&a=${p.slug}`}>Compare</Link>
      </PageHead>
      {p.uncertain && <p className="warn">Identity uncertain: this nickname played for two teams on the same day, so records below may mix different people.</p>}
      <dl className="stats">
        <Stat label="Matches" value={rec.played} /><Stat label="Won" value={rec.won} /><Stat label="Win rate" value={pct(rec.won, rec.played)} /><Stat label="LAN wins" value={rec.lan_won} />
        <Stat label="Major titles" value={titles.length} hint={titles.length ? titles.map((t) => t.year).join(", ") : undefined} />
        <Stat label="Major MVPs" value={mvps.length} />
      </dl>
      <SectionNav items={[["achievements", "Achievements"], ["performance", "Performance"], ["career", "Career"], ["matches", "Matches"], ["more", "Setup and links"]]} />

      <div className="grid" id="achievements">
        <Panel title="Major titles">
          {titles.length ? <ul className="list">{titles.map((t) => <li key={t.event}><span className="medal gold">Champion</span><div>{t.event}<small>with {t.winner} · {t.game}{t.result && ` · final ${t.result}`}</small></div></li>)}</ul> : <Empty>No Major title in the published winning rosters.</Empty>}
          <Source>Winning rosters of every Valve Major since 2013, from Wikipedia.</Source>
        </Panel>
        <Panel title="Recorded Major matches"><MajorTable runs={majors} /></Panel>
        <Panel title="Major MVP awards">{mvps.length ? <ul className="list">{mvps.map((m) => <li key={m.event}><span className="medal gold">MVP</span><div>{m.event}<small>{m.year} · won by {m.winner}</small></div></li>)}</ul> : <Empty>No Major MVP recorded.</Empty>}</Panel>
        <Panel title="Awards"><Awards rows={honours} /></Panel>
      </div>

      <Performance data={perf} range={period} />

      <div id="career">
        <div className="grid">
          <Panel title="Teams observed in match lineups">
            {stints.length ? <Table head={["Team", "First", "Last", "Matches", "Win rate"]}>{stints.map((s) => <tr key={s.slug}><td><TeamLink slug={s.slug} name={s.name} /></td><td><Day d={s.first_seen} /></td><td><Day d={s.last_seen} /></td><td>{s.played}</td><td>{pct(s.won, s.played)}</td></tr>)}</Table> : <Empty>No recorded matches.</Empty>}
          </Panel>
          <Panel title="Career history per Wikidata">
            {declared.length ? <Table head={["Team", "From", "To"]}>{declared.map((d, i) => <tr key={i}><td>{d.slug ? <Link href={`/teams/${d.slug}`}>{d.team_name}</Link> : d.team_name}</td><td><Day d={d.started} /></td><td><Day d={d.ended} /></td></tr>)}</Table> : <Empty>No corroborated career data.</Empty>}
          </Panel>
          <Panel title="By year">{years.length ? <Table head={["Year", "Matches", "Win rate"]}>{years.map((y) => <tr key={y.y}><td>{y.y}</td><td>{y.played}</td><td>{pct(y.won, y.played)}</td></tr>)}</Table> : <Empty>No data.</Empty>}</Panel>
          <Panel title="Most frequent teammates">{mates.length ? <ul className="chips">{mates.map((m) => <li key={m.slug}><Link href={`/players/${m.slug}`}>{m.nickname}</Link> {m.together}</li>)}</ul> : <Empty>No data.</Empty>}</Panel>
        </div>
        <Panel title="Timeline"><Timeline items={(await profile("player", p.slug))?.items ?? []} limit={20} /></Panel>
        <Panel title="Roster moves"><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source></Panel>
      </div>

      <Panel title="Matches" id="matches"><MatchList rows={games} /><Pager page={pg} count={games.length} params={{ range: period }} /></Panel>

      <div id="more">
        <About type="player" id={p.id} written={playerSummary({ name: p.nickname, played: rec.played, won: rec.won, teams: stints.map((s) => s.name), latest: stints[0]?.name ?? null })} />
        <div className="grid">
          <Equipment nickname={p.nickname} />
          <Elsewhere kind="player" query={p.nickname} direct={hltv.map((r) => ({ label: "HLTV profile", url: `https://www.hltv.org/player/${r.q}/${p.slug}` }))} />
        </div>
      </div>
      <Source>Rating, ADR, KAST and other individual statistics are unavailable from connected sources. {links.map((l) => <a key={l.url} href={l.url} rel="noopener noreferrer">{l.confidence === "unconfirmed" ? "Possible Wikidata entry (unconfirmed, not merged)" : `Wikidata (${l.confidence})`} ↗ </a>)}</Source>
    </>
  );
}
