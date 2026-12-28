import Link from "next/link";
import { countries, players, teamBySlug } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { slugify } from "../../lib/text.ts";
import { today } from "../../lib/dates.ts";
import { Picker } from "../components/Picker.tsx";
import { Day, PageHead, Pager, Panel, Table } from "../components/ui.tsx";
import { PlayerCard, type CardPlayer } from "../components/PlayerCard.tsx";

import { playerLeaders } from "../../lib/insights.ts";
import { Badge, pct, Source } from "../components/ui.tsx";
import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Players" };

export default async function Players({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = str(sp.q), pg = page(sp.page);
  const country = str(sp.country), team = str(sp.team), active = ["90", "365"].includes(str(sp.active)) ? str(sp.active) : "", sort = str(sp.sort);
  const found = team ? await teamBySlug(slugify(team)) : null;
  const since = active ? today(new Date(Date.now() - Number(active) * 86_400_000)) : null;
  const [rows, nations, leaders] = await Promise.all([team && !found ? [] : players(q, pg, { country, team: found?.id, since, sort }), countries("player"), playerLeaders()]);
  const params = activeParams({ q, country, team, active, sort });
  const filtered = Object.keys(params).length > 0;
  return (
    <>
      <PageHead eyebrow="Directory" title="Players" lead="Every player seen in a recorded lineup. Win rates are the results of the matches they played, not an individual rating." />
      <Filters path="/players" active={filtered} applied={params} fields={[
        { name: "q", label: "Nickname or name", value: q },
        { name: "country", label: "Country", value: country, options: [["", "All"], ...nations] },
        { name: "active", label: "Played in", value: active, options: [["", "Any time"], ["90", "Last 90 days"], ["365", "Last year"]] },
        { name: "sort", label: "Order by", value: sort, options: [["", "Team world rank"], ["recent", "Most recent match"], ["name", "Nickname"]] },
      ]}>
        <Picker key={team} name="team" label="Team" type="team" initial={found?.slug ?? ""} initialText={found?.name ?? team} />
      </Filters>
      {!filtered && pg === 1 && leaders.length > 0 && (
        <Panel title="Win rate leaders, last 180 days">
          <Table head={["#", "Player", "Win rate", "Matches won"]}>{leaders.slice(0, 5).map((l, i) => <tr key={l.slug}><td className="rank">{i + 1}</td><td><Link className="team" href={`/players/${l.slug}`}><Badge name={l.nickname} person photo={l.photo_url} /><span>{l.nickname}</span></Link></td><td>{pct(l.won, l.played)}</td><td>{l.won} of {l.played}</td></tr>)}</Table>
          <Source>Players of today&apos;s top 30 teams with at least 20 recorded matches. A team result, not an individual rating.</Source>
        </Panel>
      )}
      {rows.length ? (
        <>
          <p className="count" role="status">Showing {(pg - 1) * 50 + 1}–{(pg - 1) * 50 + rows.length}{sort === "name" ? ", by nickname" : sort === "recent" ? ", most recently seen first" : ", players of the best ranked teams first"}</p>
          <ul className="people">{rows.map((p) => (
            <li key={p.slug}>
              <PlayerCard p={p as unknown as CardPlayer} note="matches">
                <span>{p.last_seen ? <>Last match <Day d={p.last_seen} inline /></> : "No recorded match"}</span>
              </PlayerCard>
            </li>
          ))}</ul>
        </>
      ) : <div className="state"><p>No player matches these filters.</p><Link className="button" href="/players">Show all players</Link></div>}
      <Pager page={pg} count={rows.length} params={params} />
      <Source>The team shown is the last one seen in a match lineup, which may not be the player&apos;s team today.</Source>
    </>
  );
}
