import { sql } from "../../lib/db.ts";
import { powerRanking } from "../../lib/queries.ts";
import { Day, Empty, PageHead, Panel, Source, Stat, Table, TeamLink } from "../components/ui.tsx";

export const metadata = { title: "Analysis" };
const p = (x: number) => `${Math.round(x * 100)}%`;

export default async function Analysis() {
  const [rows, [model]] = await Promise.all([powerRanking(), sql`SELECT report FROM model_report`]);
  const r = model?.report;
  return (
    <>
      <PageHead title="CS Atlas analysis" lead={<span>Our own calculation. Not an official ranking.</span>} />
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
      <Panel title="How it works">
        <p>Every player starts equal. Winning raises a player&apos;s rating and losing lowers it, more when the result is a surprise. A team is the average of the five who last played for it, so a transfer moves strength with the player.</p>
        <p>It knows only who won. It does not know the maps, the pick and ban, a stand-in, illness or how much a match matters. Upsets happen often: a 70% favourite still loses about 3 times in 10.</p>
      </Panel>
      <Panel title="Power ranking · active teams">
        {rows.length ? <Table head={["#", "Team", "Our rating", "Valve #", "Matches", "Last match"]}>{rows.map((t, i) => <tr key={t.slug}><td className="rank">{i + 1}</td><td><TeamLink slug={t.slug} name={t.name} /></td><td>{Math.round(t.rating)}</td><td>{t.valve ?? "—"}</td><td>{t.games}</td><td><Day d={t.last_played} /></td></tr>)}</Table> : <Empty>No ratings yet: run pnpm sync.</Empty>}
      </Panel>
      <Source>Built from Valve Regional Standings results only. Teams need 25 matches and one in the last 60 days of data to be listed.</Source>
    </>
  );
}
