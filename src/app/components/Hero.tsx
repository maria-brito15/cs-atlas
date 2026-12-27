import Link from "next/link";
import type { DetailedMatch } from "../../lib/queries.ts";
import { today } from "../../lib/dates.ts";
import { FollowButton, LocalTime } from "./Client.tsx";
import { importanceOf } from "./MatchCard.tsx";
import { Badge, Day } from "./ui.tsx";

/** The home page opening: what to do here, and the next match worth watching. */
export function Hero({ match: m }: { match?: DetailedMatch }) {
  const stream = m?.streams?.[0];
  return (
    <section className="splash">
      <div className="pitch">
        <p className="kicker">Pro Counter-Strike, live and explained</p>
        <h1>Pick your side.<br /><em>Never miss a match.</em></h1>
        <p>Follow teams and players, see what every result leads to, and get to the broadcast in one press.</p>
        <p className="cta">
          <Link className="button primary" href="/upcoming">See what&apos;s on</Link>
          <Link className="button" href="/following">Build my feed</Link>
          <Link className="button ghost" href="/compare">Compare players</Link>
        </p>
      </div>
      {m && (
        <article className="feature" aria-label="Next big match">
          <p className="kicker">{m.status === "running" ? <span className="livedot">Live now</span> : importanceOf(m).level >= 3 ? "Next big match" : "Next match"} · {importanceOf(m).label}</p>
          <div className="faceoff">
            {[[m.a_slug, m.a_name], [m.b_slug, m.b_name]].map(([slug, name], i) => name
              ? <Link key={i} href={`/teams/${slug}`}><Badge name={name} size="lg" /><b>{name}</b></Link>
              : <span key={i}><span className="badge lg" aria-hidden="true">?</span><b>TBD</b></span>)}
          </div>
          <p className="when">{m.event_name}<br />{m.starts_at ? <><Day d={today(m.starts_at)} inline /> <LocalTime iso={m.starts_at.toISOString()} timeOnly /></> : <Day d={m.played_on} inline />}</p>
          <p className="cta">
            {stream && <a className="button primary" href={stream.url} rel="noopener noreferrer">▶ Watch {m.status === "running" ? "live" : "the stream"}</a>}
            <Link className={stream ? "button" : "button primary"} href={`/matches/${m.id}`}>Match preview</Link>
          </p>
        </article>
      )}
    </section>
  );
}

export function PickTeam({ teams }: { teams: { slug: string; name: string; position: number }[] }) {
  if (!teams.length) return null;
  return (
    <section className="pick" aria-labelledby="pick">
      <h2 id="pick">Who are you backing?</h2>
      <ul>{teams.map((t) => (
        <li key={t.slug}>
          <Link href={`/teams/${t.slug}`}><Badge name={t.name} size="lg" /><b>{t.name}</b><small>World #{t.position}</small></Link>
          <FollowButton kind="team" slug={t.slug} name={t.name} />
        </li>
      ))}</ul>
    </section>
  );
}
