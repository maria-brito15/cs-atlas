import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { parts } from "../../lib/dates.ts";
import { like, page, str, type Search } from "../../lib/params.ts";
import { TIERS, tournaments, type Tournament } from "../../lib/tournaments.ts";
import { DateTile, Day, Empty, PageHead, Pager, Panel, Source, TeamLink } from "../components/ui.tsx";
import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Events" };

const Card = ({ t }: { t: Tournament }) => (
  <article className={t.tier === "s" || t.tier === "a" ? "card level4" : "card"}>
    <div className="cardhead"><p className={t.open ? "phase" : "phase played"}>{t.open ? `${t.open} scheduled` : "Played"}</p><span>{t.tier && TIERS[t.tier]}</span></div>
    <h3><Link href={`/events/${t.slug}`}>{t.name}</Link></h3>
    <p className="explain result">{parts(t.first).full}{t.last !== t.first && ` to ${parts(t.last).full}`}</p>
    <p className="explain result">{t.teams > 0 ? `${t.teams} teams` : "Teams to be decided"} · {t.matches} {t.matches === 1 ? "match" : "matches"}</p>
    {t.winner && t.winner_slug && <p className="result">Winner: <TeamLink slug={t.winner_slug} name={t.winner} /></p>}
  </article>
);

export default async function Events({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const year = /^20\d\d$/.test(str(sp.year)) ? str(sp.year) : "", winner = str(sp.winner);
  const params = activeParams({ q, year, winner });
  const has = (v: string | null, part: string) => !part || !!v?.toLowerCase().includes(part.toLowerCase());
  const [seen, majors, rows, years] = await Promise.all([
    tournaments(),
    sql`SELECT year, event, game, winner, result FROM champion WHERE series = 'Major' ORDER BY ord DESC`,
    sql`SELECT slug, name, starts_on, ends_on, location, winner FROM event
      WHERE true ${q ? sql`AND name ILIKE ${like(q)}` : sql``} ${year ? sql`AND extract(year FROM starts_on) = ${Number(year)}` : sql``}
      ${winner ? sql`AND winner ILIKE ${like(winner)}` : sql``} ORDER BY starts_on DESC NULLS LAST, id LIMIT 50 OFFSET ${(pg - 1) * 50}`,
    sql`SELECT extract(year FROM starts_on)::int y FROM event WHERE starts_on IS NOT NULL
      UNION SELECT year FROM champion WHERE series = 'Major' UNION SELECT extract(year FROM played_on)::int FROM match WHERE event_name IS NOT NULL ORDER BY 1 DESC`,
  ]);
  const found = seen.filter((t) => has(t.name, q) && has(t.winner, winner) && (!year || t.first.startsWith(year) || t.last.startsWith(year)));
  // bigger events first among those still being played
  const current = found.filter((t) => t.open > 0).sort((a, b) => (a.tier ?? "z").localeCompare(b.tier ?? "z") || a.first.localeCompare(b.first));
  const played = found.filter((t) => t.open === 0);
  const champions = majors.filter((m) => has(m.event, q) && has(m.winner, winner) && (!year || String(m.year) === year));
  const filtered = Object.keys(params).length > 0;
  return (
    <>
      <PageHead eyebrow="Competitions" title="Tournaments" lead="What is being played now, what just finished, and who won the Majors."><Link className="button" href="/history">History and champions</Link></PageHead>
      <Filters path="/events" active={filtered} applied={params} fields={[
        { name: "q", label: "Name", value: q },
        { name: "year", label: "Year", value: year, options: [["", "All"], ...years.map((r) => String(r.y))] },
        { name: "winner", label: "Winner", value: winner },
      ]} />
      {pg === 1 && current.length > 0 && (
        <section aria-labelledby="now">
          <div className="sectionhead"><div><h2 id="now">Being played and coming up</h2></div><Link href="/upcoming">Match schedule →</Link></div>
          <div className="cards">{current.map((t) => <Card key={t.name} t={t} />)}</div>
        </section>
      )}
      {pg === 1 && champions.length > 0 && (
        <Panel title="Major champions" more="/history">
          <ul className="trophies">{champions.slice(0, filtered ? 50 : 4).map((m) => <li key={m.event}><span className="medal gold">{m.game} Major</span><b>{m.event}</b><strong>{m.winner}</strong><small>{m.year}{m.result && ` · final ${m.result}`}</small></li>)}</ul>
        </Panel>
      )}
      {pg === 1 && played.length > 0 && (
        <section aria-labelledby="recent">
          <div className="sectionhead"><div><h2 id="recent">Recently played</h2></div></div>
          <div className="cards">{played.slice(0, 24).map((t) => <Card key={t.name} t={t} />)}</div>
        </section>
      )}
      <Panel title="Archive">
        {rows.length ? <ul className="list">{rows.map((e) => (
          <li key={e.slug}>
            {e.starts_on ? <DateTile d={e.starts_on} /> : <span className="tile"><b>?</b></span>}
            <div><Link href={`/events/${e.slug}`}><strong>{e.name}</strong></Link>{/\bmajor\b/i.test(e.name) && <> <span className="medal gold">Major</span></>}<small>{e.starts_on ? <Day d={e.starts_on} inline /> : "Date unknown"}{e.location && ` · ${e.location}`}</small></div>
            {e.winner && <div className="push"><small>Winner</small><strong>{e.winner}</strong></div>}
          </li>
        ))}</ul> : <Empty>No archived event matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
        <Source>Older events from Wikidata, which covers only part of all tournaments.</Source>
      </Panel>
      <Source>Current and recent tournaments are those named on matches in the PandaScore feed, so dates and counts cover only the matches it has listed. A winner is shown only when a recorded grand final names one. Major champions come from Wikipedia.</Source>
    </>
  );
}
