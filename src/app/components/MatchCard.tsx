import Link from "next/link";
import type { DetailedMatch } from "../../lib/queries.ts";
import { importance, length, outcomes, phase, roundName } from "../../lib/stakes.ts";
import { today } from "../../lib/dates.ts";
import { Badge, Day } from "./ui.tsx";
import { LocalTime } from "./Client.tsx";

export const importanceOf = (m: DetailedMatch) => importance(m.stage?.league ?? m.event_name ?? "", m.stage?.serie ?? null, m.stage?.name ?? "", m.stage?.tier ?? null);

function Side({ slug, name, rank }: { slug: string | null; name: string | null; rank: number | null }) {
  if (!name) return <div className="contender dim"><span className="badge" aria-hidden="true">?</span><div><b>TBD</b><small>awaits an earlier result</small></div></div>;
  return (
    <Link className="contender" href={`/teams/${slug}`}>
      <Badge name={name} />
      <div><b>{name}</b><small>{rank ? <span className="rankchip">#{rank} in the world</span> : "not in the world ranking"}</small></div>
    </Link>
  );
}

const LANG: Record<string, string> = { pt: "Português", en: "English", es: "Español", ru: "Русский", fr: "Français", de: "Deutsch", zh: "中文", tr: "Türkçe", pl: "Polski" };
const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
const PHASE = { played: "Finished", live: "● Live now", due: "Should have started · waiting for the source", next: "Coming up" };

/** `bare` leaves out the matchup, for pages that already show it at the top. */
export function MatchCard({ m, bare }: { m: DetailedMatch; bare?: boolean }) {
  const imp = importanceOf(m);
  const league = m.stage?.league ?? m.event_name ?? "Unknown event";
  const out = m.stage ? outcomes({ league, stage: m.stage.name, label: m.label, hasBracket: m.stage.has_bracket, winner: m.winnerNext, loser: m.loserNext, bracketKnown: m.bracketKnown }) : null;
  const tableRows = m.stage && !m.stage.has_bracket ? m.table.filter((t) => t.team_id === m.team_a || t.team_id === m.team_b) : [];
  const when = phase(m.status, m.starts_at);
  const e = m.estimate;
  const a = e ? Math.round(e.chanceA * 100) : 0;
  return (
    <article className={`card level${imp.level} ${when}`}>
      <div className="cardhead">
        <p className={`phase ${when}`}>{PHASE[when]}</p>
        <span>{m.starts_at ? <LocalTime iso={m.starts_at.toISOString()} /> : <Day d={m.played_on} inline />}</span>
      </div>
      <h3><Link href={`/matches/${m.id}`}>{league}{m.stage?.serie ? ` ${m.stage.serie}` : ""}{m.stage?.name && ` · ${m.stage.name}`}{m.label && ` · ${roundName(m.label)}`}</Link></h3>
      {!bare && !m.a_name && !m.b_name && <p className="explain result">Both teams are still to be decided by earlier results.</p>}
      {!bare && (m.a_name || m.b_name) && <div className="versus"><Side slug={m.a_slug} name={m.a_name} rank={m.rankA} /><span>vs</span><Side slug={m.b_slug} name={m.b_name} rank={m.rankB} /></div>}
      <p className="result"><span className="imp" title={imp.why}><span aria-hidden="true">{"★".repeat(imp.level)}{"☆".repeat(5 - imp.level)}</span> {imp.label}</span></p>
      {when === "played" && m.winner && <p className="result"><strong>{m.winner === m.team_a ? m.a_name : m.b_name} won</strong>{m.score_a != null && ` ${Math.max(m.score_a, m.score_b!)}–${Math.min(m.score_a, m.score_b!)} in maps`}</p>}
      {e && (
        <div className="estimate">
          <p><b>Our estimate</b> <small>{e.confidence} confidence · an estimate, not a fact</small></p>
          <div className="bar-chance" role="img" aria-label={`${m.a_name} ${a} percent, ${m.b_name} ${100 - a} percent`}><span style={{ width: `${a}%` }} /></div>
          <p className="odds"><span>{m.a_name} {a}%</span><span>{100 - a}% {m.b_name}</span></p>
          <details><summary>Why this estimate</summary><ul>{e.reasons.map((r) => <li key={r}>{r}</li>)}</ul></details>
        </div>
      )}
      {!e && bare && when !== "played" && m.a_name && m.b_name && <p className="explain">No estimate: at least one team has too little history in our data.</p>}
      {when !== "played" && (
        <p className="watch">{m.streams?.length
          ? <>{m.streams.map((s, i) => <a key={s.url} className={i === 0 ? "button primary" : undefined} href={s.url} rel="noopener noreferrer" title={`${host(s.url)}${s.official ? ", official broadcast" : ""}`}>{i === 0 && "▶ Watch · "}{(s.language && LANG[s.language]) || s.language || host(s.url)} ↗</a>)}</>
          : <span className="dim">No broadcast link published yet.</span>}</p>
      )}
      {out && when !== "played" && (
        <dl className="stakes">
          <div className="w"><dt>Winner</dt><dd>{out.win.text}{out.win.next?.at && <> <Day d={today(out.win.next.at)} inline /></>}</dd></div>
          <div><dt>Loser</dt><dd>{out.lose.text}{out.lose.next?.at && <> <Day d={today(out.lose.next.at)} inline /></>}</dd></div>
        </dl>
      )}
      {m.stage && !m.stage.has_bracket && <p className="explain">This stage is a table: every result counts, and the best-placed teams move on.{tableRows.length > 0 && <> Now: {tableRows.map((t) => `${t.name} #${t.rank}${t.wins != null ? ` (${t.wins} wins, ${t.losses} losses)` : ""}`).join(", ")}.</>}</p>}
      {m.bracketKnown && m.stage && <p className="explain"><Link href={`/brackets/${m.stage.ps_id}`}>See the full bracket →</Link></p>}
      {m.stages.length > 1 && (
        <details><summary>Tournament stages</summary><ol className="path" aria-label="Stages of this tournament">
          {m.stages.map((s) => <li key={s.ps_id} aria-current={s.ps_id === m.stage_id ? "step" : undefined}>{s.name}{s.starts_at && <small>{today(s.starts_at).slice(5).split("-").reverse().join("/")}</small>}</li>)}
        </ol></details>
      )}
      <details><summary>About this match</summary><p className="explain">{[imp.why, length(m.best_of), m.stage?.prizepool && `Prize pool of this stage: ${m.stage.prizepool}`, m.stage?.mode === "offline" ? "Played in person (LAN)" : m.stage?.mode === "online" ? "Played online" : null].filter(Boolean).join(" · ")}</p></details>
    </article>
  );
}

export function CardList({ rows }: { rows: DetailedMatch[] }) {
  return (
    <>
      {[...Map.groupBy(rows, (m) => m.starts_at && m.status !== "finished" ? today(m.starts_at) : m.played_on)].map(([d, list]) => (
        <section key={d}><h3 className="dayhead"><Day d={d} inline /></h3><div className="cards">{list.map((m) => <MatchCard key={m.id} m={m} />)}</div></section>
      ))}
    </>
  );
}
