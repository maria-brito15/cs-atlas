import { str, type Search } from "../../lib/params.ts";
import { sql } from "../../lib/db.ts";
import { powerRanking } from "../../lib/queries.ts";
import { Day, Empty, PageHead, Panel, Source, Stat, Table, TeamLink } from "../components/ui.tsx";

import { activeParams, Filters } from "../components/Filters.tsx";
export const metadata = { title: "Analysis" };
const p = (x: number) => `${Math.round(x * 100)}%`;

export default async function Analysis({ searchParams }: { searchParams: Search }) {
  const team = str((await searchParams).team);
  const [all, [model]] = await Promise.all([powerRanking(), sql`SELECT report FROM model_report`]);
  const r = model?.report;
  const rows = all.map((t, i) => ({ ...(t as { slug: string; name: string; rating: number; games: number; valve: number | null; last_played: string }), place: i + 1 })).filter((t) => !team || t.name.toLowerCase().includes(team.toLowerCase()));
  return (
    <>
      <PageHead eyebrow="Analyse" title="CS Atlas analysis" lead={<span>Our own calculation. Not an official ranking.</span>} />
      {r && (
        <>
          <dl className="stats">
            <Stat label="Right pick" value={p(r.accuracy)} hint={`${r.matches.toLocaleString("en-US")} matches the model had not seen`} />
            <Stat label="Ours, ranked pairs" value={p(r.modelOnRanked)} hint={`${r.rankMatches.toLocaleString("en-US")} matches`} />
            <Stat label="Valve ranking, same pairs" value={p(r.rankAccuracy)} hint="pick the better placed team" />
            <Stat label="Brier score" value={r.brier.toFixed(3)} hint="0 is perfect, 0.25 is a coin flip" />
          </dl>
          <p className="source">Tested on matches from <Day d={r.testFrom} inline /> to <Day d={r.testTo} inline />.</p>
        </>
      )}
      <Panel title="How it works, in plain words">
        <p>Think of a points score for each player. It goes up when they win and down when they lose.</p>
        <ol>
          <li>Everyone starts with <strong>1500 points</strong>.</li>
          <li>A team&apos;s strength is the <strong>average of its five players</strong>.</li>
          <li>The gap between two teams gives the chance of winning. Level teams are <strong>50/50</strong>; a team 200 points ahead is about <strong>76% to win</strong>.</li>
          <li>After each match, points move from the losers to the winners, and <strong>surprises move more</strong>.</li>
        </ol>
        {r && (
          <Table head={["Result", "Each winner gains, each loser loses"]}>
            {([["Two level teams", 0.5], ["The 76% favourite wins, as expected", 0.76], ["The underdog wins", 0.24]] as const).map(([what, chance]) => <tr key={what}><td>{what}</td><td>about {Math.round(r.k * (1 - chance))} points</td></tr>)}
          </Table>
        )}
        <p>So beating a strong team counts for more than beating a weak one, and a player who changes team takes their points along.</p>
        {r && <p>To check it, we ask it who would win matches it has not seen yet. It was right about <strong>{Math.round(r.accuracy * 100)} times in 100</strong>; a coin flip gets about 50.</p>}
        <p>It only knows who won. It does not know which maps were played, whether someone was ill or how much the match mattered, so upsets are common.</p>
      </Panel>
      <Panel title="Power ranking · active teams">
        <Filters path="/analysis" active={!!team} fields={[{ name: "team", label: "Team name", value: team }]} />
        {rows.length ? <Table head={["#", "Team", "Our rating", "Valve #", "Matches", "Last match"]}>{rows.map((t) => <tr key={t.slug}><td className="rank">{t.place}</td><td><TeamLink slug={t.slug} name={t.name} /></td><td>{Math.round(t.rating)}</td><td>{t.valve ?? "—"}</td><td>{t.games}</td><td><Day d={t.last_played} /></td></tr>)}</Table> : <Empty>No team to show.</Empty>}
      </Panel>
      <Source>Built from Valve Regional Standings results only. Teams need 25 matches and one in the last 60 days of data to be listed.</Source>
    </>
  );
}
