import Link from "next/link";
import type { DetailedMatch, MatchRow } from "../../lib/queries.ts";
import { today } from "../../lib/dates.ts";
import { FollowButton, LocalTime } from "./Client.tsx";
import { importanceOf } from "./MatchCard.tsx";
import { PlayerCard } from "./PlayerCard.tsx";
import { Badge, Day } from "./ui.tsx";

/** Live first, then the biggest, then the soonest. A match between two unknown teams only counts if it is live or a big one. */
export function pickFeature(open: DetailedMatch[]) {
  return open.filter((m) => m.status === "running" || m.a_name || m.b_name || importanceOf(m).level >= 3)
    .sort((a, b) => Number(b.status === "running") - Number(a.status === "running") || importanceOf(b).level - importanceOf(a).level || a.starts_at!.getTime() - b.starts_at!.getTime())[0];
}

function Team({ slug, name, lost }: { slug: string | null; name: string | null; lost?: boolean }) {
  if (!name) return <span className="contender"><span className="badge lg" aria-hidden="true">?</span><b>TBD</b></span>;
  return <Link className={lost ? "contender lost" : "contender"} href={`/teams/${slug}`}><Badge name={name} size="lg" /><b>{name}</b></Link>;
}

function Upcoming({ m }: { m: DetailedMatch }) {
  const stream = m.streams?.[0];
  const live = m.status === "running";
  return (
    <article className="feature" aria-label="Featured match">
      <p className={live ? "eyebrow live" : "eyebrow"}>{live ? "● Live now" : importanceOf(m).level >= 3 ? "Next big match" : "Next match"} · {importanceOf(m).label}</p>
      <div className="board">
        <Team slug={m.a_slug} name={m.a_name} />
        <div className="middle"><strong>VS</strong>{m.best_of && <small>Best of {m.best_of}</small>}</div>
        <Team slug={m.b_slug} name={m.b_name} />
      </div>
      <p className="when">{m.stage?.league ?? m.event_name}{m.stage?.name && ` · ${m.stage.name}`}<br />{m.starts_at ? <><Day d={today(m.starts_at)} inline /> · <LocalTime iso={m.starts_at.toISOString()} timeOnly /></> : <Day d={m.played_on} inline />}</p>
      <p className="cta">
        {stream && <a className="button primary" href={stream.url} rel="noopener noreferrer">▶ Watch {live ? "live" : "the stream"}</a>}
        <Link className={stream ? "button" : "button primary"} href={`/matches/${m.id}`}>Match preview</Link>
      </p>
    </article>
  );
}

function Result({ m }: { m: MatchRow }) {
  return (
    <article className="feature" aria-label="Latest result between ranked teams">
      <p className="eyebrow">Latest result between top-50 teams</p>
      <div className="board">
        <Team slug={m.a_slug} name={m.a_name} lost={m.winner !== m.team_a} />
        <div className="middle"><strong>{m.score_a != null && m.score_b != null ? `${m.score_a} : ${m.score_b}` : m.winner === m.team_a ? "W – L" : "L – W"}</strong><small>Final</small></div>
        <Team slug={m.b_slug} name={m.b_name} lost={m.winner !== m.team_b} />
      </div>
      <p className="when">{m.event_name && <>{m.event_name}<br /></>}<Day d={m.played_on} inline /></p>
      <p className="cta"><Link className="button primary" href={`/matches/${m.id}`}>Match details</Link><Link className="button" href="/upcoming">Full schedule</Link></p>
    </article>
  );
}

/** The home page opening: what the site is, and the match worth looking at now. */
export function Hero({ match, result, counts }: { match?: DetailedMatch; result?: MatchRow; counts: { matches: number; teams: number; players: number } }) {
  return (
    <section className="splash">
      <div className="pitch">
        <span className="eyebrow">Competitive Counter-Strike, with sources</span>
        <h1>The pro scene,<br /><em>mapped.</em></h1>
        <p>Schedules and what is at stake, world rankings, team and player records, and the history behind them. Follow your side and keep up.</p>
        <p className="cta">
          <Link className="button primary" href="/upcoming">See what&apos;s on</Link>
          <Link className="button" href="/following">Build my feed</Link>
          <Link className="button ghost" href="/compare?type=player">Compare players →</Link>
        </p>
        <dl className="counts">
          {([["matches recorded", counts.matches], ["teams", counts.teams], ["players", counts.players]] as const).map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n.toLocaleString("en-US")}</dd></div>)}
        </dl>
      </div>
      {match ? <Upcoming m={match} /> : result ? <Result m={result} /> : null}
    </section>
  );
}

export function TopTeams({ teams, asOf }: { teams: { slug: string; name: string; position: number; points: number; previous: number | null; roster: string[] }[]; asOf: string }) {
  if (!teams.length) return null;
  return (
    <section className="section" aria-labelledby="top">
      <div className="sectionhead">
        <div><h2 id="top">World ranking</h2><p>Valve Regional Standings, published <Day d={asOf} inline />. Follow a team to add it to your feed, saved in this browser.</p></div>
        <Link href="/rankings">Full ranking →</Link>
      </div>
      <ul className="toplist">{teams.map((t) => {
        const move = t.previous == null ? 0 : t.previous - t.position;
        return (
          <li key={t.slug}>
            <div className="pos">#{t.position}{move !== 0 && <span className={move > 0 ? "up" : "down"}>{move > 0 ? "▲" : "▼"} {Math.abs(move)}</span>}</div>
            <Link href={`/teams/${t.slug}`}><Badge name={t.name} size="lg" /><b>{t.name}</b><small>{t.points} points</small></Link>
            <small className="dim roster-line">{t.roster.join(" · ")}</small>
            <FollowButton kind="team" slug={t.slug} name={t.name} />
          </li>
        );
      })}</ul>
    </section>
  );
}

export function PlayersInForm({ players }: { players: { slug: string; nickname: string; team: string | null; country: string | null; photo_url: string | null; played: number; won: number }[] }) {
  if (!players.length) return null;
  return (
    <section className="section" aria-labelledby="inform">
      <div className="sectionhead">
        <div><h2 id="inform">Players in form</h2><p>Best team win rate over the last 180 days, among players of top-30 teams with 20 or more recorded matches. Not an individual rating.</p></div>
        <Link href="/players">All players →</Link>
      </div>
      <ul className="people">{players.map((p) => <li key={p.slug}><PlayerCard p={p} note="last 180 days" /></li>)}</ul>
    </section>
  );
}
