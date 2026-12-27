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
  const pg = page((await searchParams).page);
  const [rec, stints, years, mates, games, declared, links, transfers, honours] = await Promise.all([
    record({ player: p.id }), playerStints(p.id), playerByYear(p.id), teammates(p.id), matches({ player: p.id, page: pg }),
    sql`SELECT d.team_name, d.started, d.ended, t.slug FROM declared_membership d LEFT JOIN team t ON t.id = d.team_id WHERE d.player_id = ${p.id} ORDER BY d.started DESC NULLS LAST`,
    sql`SELECT url, confidence FROM external_id WHERE source = 'wikidata' AND entity_type = 'player' AND entity_id = ${p.id}`,
    moves({ player: p.id }), awards("player", p.id),
  ]);
  return (
    <>
      <PageHead title={p.nickname} badgeName={p.nickname} person lead={<>
        {!p.real_name && !p.country && !p.birth_date && <span>No verified biography</span>}
        {p.real_name && <span>{p.real_name}</span>}
        {p.country && <Flag country={p.country} />}
        {p.birth_date && <span>Born {p.birth_date.endsWith("-01-01") ? p.birth_date.slice(0, 4) : parts(p.birth_date).full}</span>}
        {stints[0] && <span>Last match <Day d={stints[0].last_seen} inline /></span>}
      </>}>
        <FollowButton kind="player" slug={p.slug} name={p.nickname} />
        <Link className="button" href={`/compare?type=player&a=${p.slug}`}>Compare</Link>
      </PageHead>
      {p.uncertain && <p className="warn">Identity uncertain: this nickname played for two teams on the same day, so records below may mix different people.</p>}
      <dl className="stats"><Stat label="Matches" value={rec.played} /><Stat label="Won" value={rec.won} /><Stat label="Win rate" value={pct(rec.won, rec.played)} /><Stat label="LAN wins" value={rec.lan_won} /></dl>
      <Elsewhere kind="player" query={p.nickname} direct={(await sql`SELECT external_id q FROM external_id WHERE source = 'hltv' AND entity_type = 'player' AND entity_id = ${p.id} LIMIT 1`).map((r) => ({ label: "HLTV profile", url: `https://www.hltv.org/player/${r.q}/${p.slug}` }))} />
      <Panel title="Timeline"><Timeline items={(await profile("player", p.slug))?.items ?? []} limit={20} /></Panel>
      <About type="player" id={p.id} written={playerSummary({ name: p.nickname, played: rec.played, won: rec.won, teams: stints.map((s) => s.name), latest: stints[0]?.name ?? null })} />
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
      <Panel title="Roster moves"><Moves rows={transfers} /><Source>{MOVES_NOTE}</Source></Panel>
      <Panel title="Awards"><Awards rows={honours} /></Panel>
      <Panel title="Matches"><MatchList rows={games} /><Pager page={pg} count={games.length} params={{}} /></Panel>
      <Source>Rating, ADR, KAST and other individual statistics are unavailable from connected sources. {links.map((l) => <a key={l.url} href={l.url} rel="noopener noreferrer">{l.confidence === "unconfirmed" ? "Possible Wikidata entry (unconfirmed, not merged)" : `Wikidata (${l.confidence})`} ↗ </a>)}</Source>
    </>
  );
}
