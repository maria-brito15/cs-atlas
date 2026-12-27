import Link from "next/link";
import { countries, players, teamBySlug } from "../../lib/queries.ts";
import { page, str, type Search } from "../../lib/params.ts";
import { slugify } from "../../lib/text.ts";
import { today } from "../../lib/dates.ts";
import { Picker } from "../components/Picker.tsx";
import { Day, Empty, Flag, Pager, Panel, Table, TeamLink } from "../components/ui.tsx";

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
  return (
    <>
      <h1>Players</h1>
      <Filters path="/players" active={Object.keys(params).length > 0} fields={[
        { name: "q", label: "Nickname or name", value: q },
        { name: "country", label: "Country", value: country, options: [["", "All"], ...nations] },
        { name: "active", label: "Played in", value: active, options: [["", "Any time"], ["90", "Last 90 days"], ["365", "Last year"]] },
        { name: "sort", label: "Order by", value: sort, options: [["", "Most recent"], ["name", "Nickname"]] },
      ]}>
        <Picker key={team} name="team" label="Team" type="team" initial={found?.slug ?? ""} initialText={found?.name ?? team} />
      </Filters>
      {!Object.keys(params).length && pg === 1 && leaders.length > 0 && (
        <Panel title="Win rate leaders, last 180 days">
          <ol className="leaders">{leaders.map((l, i) => <li key={l.slug}><Link href={`/players/${l.slug}`}><span className="rank">{i + 1}</span><Badge name={l.nickname} person photo={l.photo_url} /><b>{l.nickname}</b><span>{pct(l.won, l.played)}</span><small>{l.won} of {l.played}</small></Link></li>)}</ol>
          <Source>Players of today's top 30 teams with at least 20 recorded matches. A team result, not an individual rating.</Source>
        </Panel>
      )}
      <Panel title="Results">
        {rows.length ? <Table head={["Player", "Name", "Country", "Last recorded team", "Last match"]}>{rows.map((p) => <tr key={p.slug}><td><Link href={`/players/${p.slug}`}>{p.nickname}</Link>{p.uncertain && <abbr title="This nickname may belong to more than one person"> ?</abbr>}</td><td>{p.real_name ?? "—"}</td><td><Flag country={p.country} /></td><td>{p.team ? <TeamLink slug={p.team_slug} name={p.team} /> : "—"}</td><td><Day d={p.last_seen} /></td></tr>)}</Table> : <Empty>No player matches.</Empty>}
        <Pager page={pg} count={rows.length} params={params} />
      </Panel>
    </>
  );
}
