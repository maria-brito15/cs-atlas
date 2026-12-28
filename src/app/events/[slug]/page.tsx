import { Elsewhere } from "../../components/Elsewhere.tsx";
import type { MatchRow } from "../../../lib/queries.ts";
import { matches } from "../../../lib/queries.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TIERS, tournamentBySlug, type Tournament } from "../../../lib/tournaments.ts";
import { today } from "../../../lib/dates.ts";
import { sql } from "../../../lib/db.ts";
import { About } from "../../components/About.tsx";
import { FollowButton } from "../../components/Client.tsx";
import { Day, Empty, MatchList, Panel, Profile, Source, TeamLink } from "../../components/ui.tsx";

/** A tournament known only from its matches. */
async function Recorded({ t }: { t: Tournament }) {
  const [open, done] = await Promise.all([
    matches({ event: t.name, status: ["scheduled", "running"], limit: 100 }),
    matches({ event: t.name, limit: 100 }),
  ]);
  // the search is by substring, so keep this tournament's own matches
  const mine = (list: MatchRow[]) => list.filter((g) => g.event_name === t.name);
  const taking = new Map(mine([...open, ...done]).flatMap((g) => [[g.a_slug, g.a_name], [g.b_slug, g.b_name]]).filter(([s]) => s) as [string, string][]);
  // a match long past its start that the source never closed is not coming up
  const next = mine(open).filter((g) => g.played_on >= today(new Date(Date.now() - 86_400_000)));
  return (
    <>
      <Profile eyebrow={t.tier ? `Tournament · ${TIERS[t.tier]}` : "Tournament"} title={t.name} subtitle={t.winner && <>Winner: <strong>{t.winner}</strong></>} facts={<>
        <span>First match <Day d={t.first} inline /></span>
        <span>Latest listed <Day d={t.last} inline /></span>
        <span>{t.teams > 0 ? `${t.teams} teams` : "Teams to be decided"} · {t.matches} {t.matches === 1 ? "match" : "matches"}</span>
      </>}>
        <FollowButton kind="event" slug={t.slug} name={t.name} />
        {t.stage_id && <Link className="button" href={`/brackets/${t.stage_id}`}>Bracket</Link>}
      </Profile>
      {taking.size > 0 && <Panel title="Teams"><ul className="chips">{[...taking].map(([s, name]) => <li key={s}><TeamLink slug={s} name={name} /></li>)}</ul></Panel>}
      {next.length > 0 && <Panel title="Scheduled, no result yet"><MatchList rows={next} /></Panel>}
      <Panel title="Results"><MatchList rows={mine(done)} empty="No result recorded yet." /></Panel>
      <Elsewhere kind="event" query={t.name} />
      <Source>Built from the matches PandaScore listed under this name; the full field and format may be larger.</Source>
    </>
  );
}

export default async function Event({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.replaceAll("\0", "");
  const [e] = await sql`SELECT e.*, x.url source FROM event e LEFT JOIN external_id x ON x.entity_type = 'event' AND x.entity_id = e.id WHERE e.slug = ${slug}`;
  if (!e) {
    const t = await tournamentBySlug(slug);
    if (!t) notFound();
    return <Recorded t={t} />;
  }
  // the schedule and this event list come from different sources, so only an identical name links them
  const games: MatchRow[] = (await Promise.all([
    matches({ event: e.name, status: ["scheduled", "running"], limit: 50 }),
    matches({ event: e.name, limit: 50 }),
  ])).flat();
  const taking = new Map(games.flatMap((g) => [[g.a_slug, g.a_name], [g.b_slug, g.b_name]]).filter(([s]) => s) as [string, string][]);
  return (
    <>
      <Profile eyebrow={/\bmajor\b/i.test(e.name) ? "Tournament · Major" : "Tournament"} title={e.name} subtitle={e.winner && <>Winner: <strong>{e.winner}</strong></>} facts={<>
        {e.starts_on ? <span>Starts <Day d={e.starts_on} inline /></span> : <span>Date unknown</span>}
        {e.ends_on && <span>Ends <Day d={e.ends_on} inline /></span>}
        {e.location && <span>{e.location}</span>}
        {e.website && <a href={e.website} rel="noopener noreferrer">Official website ↗</a>}
      </>}>
        <FollowButton kind="event" slug={e.slug} name={e.name} />
      </Profile>
      <About type="event" id={e.id} />
      {games.length ? (
        <>
          <Panel title="Teams in recorded matches"><ul className="chips">{[...taking].map(([s, name]) => <li key={s}><TeamLink slug={s} name={name} /></li>)}</ul></Panel>
          <Panel title="Matches"><MatchList rows={games} /></Panel>
        </>
      ) : <p className="source">Participants, matches and bracket are not linked to this tournament by the connected sources.</p>}
      <Elsewhere kind="event" query={e.name} />
      <Source>{e.source && <a href={e.source} rel="noopener noreferrer">Source: Wikidata ↗</a>}</Source>
    </>
  );
}
