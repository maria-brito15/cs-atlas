import Link from "next/link";
import { sql } from "../../lib/db.ts";
import { today } from "../../lib/dates.ts";
import { Day, Empty, PageHead, Panel, Source } from "../components/ui.tsx";

export const metadata = { title: "Counter-Strike 2 basics" };

const MODES: [string, string][] = [
  ["Competitive", "Five against five, bomb or hostage rounds. You may pick any map, and you have a rank for each map."],
  ["Premier", "Like Competitive, but the two teams ban and vote from a seven-map pool, and you get a number rating. It is the closest to how professionals play."],
  ["Wingman", "Two against two on one bombsite. First to 9 rounds."],
  ["Casual", "A relaxed bomb mode with bigger teams and no rank."],
  ["Deathmatch", "No objective: get as many kills as you can."],
  ["Arms Race", "Every kill moves you to the next weapon. The first to finish them all, ending with the knife, wins."],
  ["Retakes", "Three defenders hold a planted site against four who try to take it back. First to 8 rounds."],
  ["Rush", "Three against three, fighting for control of a small tower."],
];
const CURIOSITIES = [
  "Counter-Strike began as a fan-made modification of Half-Life, by Minh Le and Jess Cliffe. Valve then bought it and released it in November 2000.",
  "The first big international tournament was the CPL Winter Championship in Dallas in 2001, won by Ninjas in Pyjamas, with a $150,000 prize pool.",
  "Counter-Strike: Source (2004) split the community: many professionals kept playing 1.6.",
  "In CS2, smoke grenades fill the space around them, and bullets and explosions can push holes through the smoke.",
  "Reloading in CS2 throws away the bullets left in the magazine instead of returning them to your reserve.",
];

export default async function Cs2() {
  const [[pool], news] = await Promise.all([
    sql`SELECT value, source_url FROM fact WHERE key = 'active-duty'`,
    sql`SELECT title, url, published_at FROM news ORDER BY published_at DESC LIMIT 6`,
  ]);
  const [asOf, maps] = pool?.value.split("|") ?? [];
  return (
    <>
      <PageHead title="Counter-Strike 2 in short" lead={<span>What you need to follow a match.</span>}><Link className="button" href="/history">Champions since the start</Link></PageHead>
      <div className="grid">
        <Panel title="How a round works">
          <ul>
            <li>Two teams of five: <strong>Terrorists</strong> and <strong>Counter-Terrorists</strong>.</li>
            <li>Terrorists try to plant a bomb at one of two sites and protect it until it explodes.</li>
            <li>Counter-Terrorists try to stop them: defuse the bomb, eliminate them or let the clock run out.</li>
            <li>Nobody comes back until the next round. Money earned buys the weapons for the following one.</li>
            <li>A map usually ends when a team wins <strong>13 rounds</strong>.</li>
          </ul>
        </Panel>
        <Panel title="Active Duty maps">
          {maps ? <><ul className="chips">{maps.split(",").map((m: string) => <li key={m}>{m}</li>)}</ul><p>The maps used in professional play and Premier, as of <strong>{asOf}</strong>. Valve changes the list from time to time.</p><Source><a href={pool.source_url} rel="noopener noreferrer">Source: Wikipedia</a> (CC BY-SA 4.0).</Source></> : <Empty>Not imported yet: run pnpm sync history.</Empty>}
        </Panel>
      </div>
      <Panel title="Game modes"><ul className="list">{MODES.map(([n, d]) => <li key={n}><div><strong>{n}</strong><small>{d}</small></div></li>)}</ul></Panel>
      <div className="grid">
        <Panel title="Curiosities"><ul>{CURIOSITIES.map((c) => <li key={c}>{c}</li>)}</ul></Panel>
        <Panel title="Latest game updates and announcements" more="/news">
          {news.length ? <ul className="list">{news.map((n) => <li key={n.url}><div><a href={n.url} rel="noopener noreferrer">{n.title} ↗</a><small><Day d={today(n.published_at)} inline /></small></div></li>)}</ul> : <Empty>No announcement imported.</Empty>}
        </Panel>
      </div>
      <Source>Summarised from the Wikipedia articles on <a href="https://en.wikipedia.org/wiki/Counter-Strike_2" rel="noopener noreferrer">Counter-Strike 2</a> and its predecessors (CC BY-SA 4.0). The game changes with updates.</Source>
    </>
  );
}
