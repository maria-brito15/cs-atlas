import Link from "next/link";
import { cache, Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { sql } from "../../lib/db.ts";
import type { MatchRow, MoveRow } from "../../lib/queries.ts";
import { LocalTime } from "./Client.tsx";
import { parts, relative, today } from "../../lib/dates.ts";
import { badge, flag } from "../../lib/identity.ts";

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;
export const pct = (won: number, played: number) => (played ? `${Math.round((won / played) * 100)}%` : "—");
export const Source = ({ children }: { children: ReactNode }) => <p className="source">{children}</p>;
export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) => (
  <div className="stat"><dt>{label}</dt><dd>{value}{hint && <small>{hint}</small>}</dd></div>
);

/** Weekday, date and distance from today. Values on 1 January are year-only in the source, so only the year shows. */
export function Day({ d, inline }: { d: string | null | undefined; inline?: boolean }) {
  if (!d) return <span className="dim">—</span>;
  if (d.endsWith("-01-01")) return <span className="day">{d.slice(0, 4)}</span>;
  const p = parts(d);
  return (
    <time className={inline ? "day inline" : "day"} dateTime={d}>
      <span>{p.weekday}, {p.full}</span> <small>{relative(d)}</small>
    </time>
  );
}

export function DateTile({ d }: { d: string }) {
  if (d.endsWith("-01-01")) return <span className="tile"><b>{d.slice(2, 4)}</b><small>{d.slice(0, 4)}</small></span>;
  const p = parts(d);
  return <time className="tile" dateTime={d} title={`${p.weekdayLong}, ${p.full}`}><small>{p.weekday}</small><b>{p.day}</b><small>{p.month}</small></time>;
}

// one lookup per request, shared by every badge on the page
const logos = cache(async () => new Map((await sql`SELECT name, logo_url FROM team WHERE logo_url IS NOT NULL`).map((r) => [r.name as string, r.logo_url as string])));

// the full photos are ~220 KB each; the CDN's thumbnail is enough at small sizes
export const thumb = (url: string) => url.replace(/\/([^/]+)$/, "/thumb_$1");

export async function Badge({ name, size, person, photo, original }: { name: string; size?: "lg"; person?: boolean; photo?: string | null; original?: boolean }) {
  const logo = person ? photo && (original ? photo : thumb(photo)) : (await logos()).get(name);
  if (logo) return <img className={`badge ${person ? "photo" : "logo"}${size ? " lg" : ""}`} src={logo} alt="" loading={original ? "eager" : "lazy"} referrerPolicy="no-referrer" />;
  const b = badge(name);
  return <span className={size ? "badge lg" : "badge"} style={{ ["--hue" as string]: b.hue }} aria-hidden="true">{b.initials}</span>;
}

export const Flag = ({ country }: { country: string | null }) => (country ? <span className="flag" title={country}>{flag(country)} <span>{country}</span></span> : <span className="dim">—</span>);

export function TeamLink({ slug, name }: { slug: string; name: string }) {
  return <Link className="team" href={`/teams/${slug}`}><Badge name={name} /><span>{name}</span></Link>;
}

export function Panel({ title, more, id, children }: { title: string; more?: string; id?: string; children: ReactNode }) {
  return (
    <section className="panel" id={id}>
      <h2><span>{title}</span>{more && <Link href={more}>View all →</Link>}</h2>
      {children}
    </section>
  );
}

export function PageHead({ title, eyebrow, lead, children }: { title: string; eyebrow?: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="pagehead">
      <div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{lead && <p>{lead}</p>}</div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

/** Identity header of a player, team, organization or event: picture, name, facts and actions. */
export function Profile({ title, eyebrow, badgeName, person, photo, subtitle, facts, children }: { title: string; eyebrow: string; badgeName?: string; person?: boolean; photo?: string | null; subtitle?: ReactNode; facts?: ReactNode; children?: ReactNode }) {
  return (
    <div className="profile">
      {badgeName && <div className="avatar"><Badge name={badgeName} size="lg" person={person} photo={photo} original /></div>}
      <div className="id">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle && <p className="realname">{subtitle}</p>}
        {facts && <div className="facts">{facts}</div>}
        {children && <div className="actions">{children}</div>}
      </div>
    </div>
  );
}

/** The last results of one team, oldest first, each linking to its match. */
export function Form({ games, team }: { games: MatchRow[]; team: (m: MatchRow) => number | null }) {
  return (
    <div className="form">{games.map((g) => {
      const side = team(g);
      const win = g.winner === side;
      const label = `${win ? "Won" : "Lost"} vs ${(g.team_a === side ? g.b_name : g.a_name) ?? "TBD"}, ${g.played_on}`;
      return <Link key={g.id} href={`/matches/${g.id}`} className={win ? "w" : "l"} title={label} aria-label={label}>{win ? "W" : "L"}</Link>;
    })}</div>
  );
}

/** A section that stays closed until asked for, so long supporting tables do not bury the page. */
export function More({ title, children }: { title: string; children: ReactNode }) {
  return <details className="more"><summary>{title}</summary><div>{children}</div></details>;
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  // each cell carries its column name, which phones show instead of the header row
  const rows = Children.map(children, (row) => !isValidElement(row) ? row : cloneElement(row as ReactElement<{ children?: ReactNode }>, {
    children: Children.toArray((row as ReactElement<{ children?: ReactNode }>).props.children).map((cell, i) =>
      isValidElement(cell) && cell.type === "td" ? cloneElement(cell as ReactElement<{ "data-label"?: string }>, { "data-label": head[i] || undefined }) : cell),
  }));
  return (
    <div className={head.length > 4 ? "scroll stacked" : "scroll"}>
      <table><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows}</tbody></table>
    </div>
  );
}

function MatchItem({ m }: { m: MatchRow }) {
  const side = (id: number | null, slug: string | null, name: string | null, cls: string) => !name ? (
    <span className={`side ${cls} dim`}><span>TBD</span></span>
  ) : (
    <Link href={`/teams/${slug}`} className={`side ${cls}${m.winner === id ? " won" : m.winner ? " lost" : ""}`}><span>{name}</span><Badge name={name} /></Link>
  );
  const score = m.score_a != null && m.score_b != null ? `${m.score_a} : ${m.score_b}` : m.winner ? (m.winner === m.team_a ? "W – L" : "L – W") : "vs";
  return (
    <li>
      {side(m.team_a, m.a_slug, m.a_name, "a")}
      <Link className="score" href={`/matches/${m.id}`} aria-label={`Match details, ${m.a_name ?? "TBD"} vs ${m.b_name ?? "TBD"}`}>{score}</Link>
      {side(m.team_b, m.b_slug, m.b_name, "b")}
      <span className="tag">{m.status === "running" ? <em className="live">Live</em> : m.status === "scheduled" && m.starts_at ? <em><LocalTime iso={m.starts_at.toISOString()} timeOnly /></em> : m.lan ? <em>LAN</em> : null}</span>
      {m.status !== "finished" && m.event_name && <span className="event">{m.event_name}</span>}
    </li>
  );
}

/** Matches grouped under one dated heading per day. */
export function MatchList({ rows, empty = "No matches recorded for this selection." }: { rows: MatchRow[]; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const days = [...Map.groupBy(rows, (m) => (m.status !== "finished" && m.starts_at ? today(m.starts_at) : m.played_on))];
  return (
    <div className="days">
      {days.map(([d, list]) => (
        <div key={d}>
          <h3><Day d={d} inline /></h3>
          <ul className="matches">{list.map((m) => <MatchItem key={m.id} m={m} />)}</ul>
        </div>
      ))}
    </div>
  );
}

export function Pager({ page, count, params }: { page: number; count: number; params: Record<string, string> }) {
  if (page === 1 && count < 50) return null;
  const href = (p: number) => `?${new URLSearchParams({ ...params, page: String(p) })}`;
  return (
    <nav className="pager" aria-label="Pagination">
      {page > 1 && <Link href={href(page - 1)}>← Previous</Link>}
      <span>Page {page}</span>
      {count === 50 && <Link href={href(page + 1)}>Next →</Link>}
    </nav>
  );
}

export function Moves({ rows }: { rows: MoveRow[] }) {
  if (!rows.length) return <Empty>No move observed in recorded lineups.</Empty>;
  return (
    <ul className="moves">
      {rows.map((m) => (
        <li key={`${m.player_slug}-${m.first_at_to}-${m.to_slug}`}>
          <Link className="who" href={`/players/${m.player_slug}`}>{m.player}</Link>
          <span className="route"><TeamLink slug={m.from_slug} name={m.from_name} /><span aria-label="to">→</span><TeamLink slug={m.to_slug} name={m.to_name} /></span>
          <span className="when"><Day d={m.first_at_to} /><small>last at old team {parts(m.last_at_from).full}</small></span>
        </li>
      ))}
    </ul>
  );
}
export const MOVES_NOTE = "Observed in match lineups (3+ matches at each team), not official transfer announcements. Loans, benchings and renames can look like moves.";

export function Awards({ rows }: { rows: readonly Record<string, any>[] }) {
  if (!rows.length) return <Empty>No award recorded in Wikidata. This is not a complete list.</Empty>;
  return <ul>{rows.map((a) => <li key={`${a.name}-${a.year}`}>{a.year ?? "year unknown"} · <a href={a.source_url} rel="noopener noreferrer">{a.name}</a></li>)}</ul>;
}
