import Link from "next/link";
import { importance } from "../../lib/stakes.ts";
import { PageHead, Panel } from "../components/ui.tsx";

export const metadata = { title: "Beginner's guide" };

const LEVELS = [
  importance("Major", null, "", "s"), importance("Major qualifier", null, "", "a"), importance("", null, "", "s"),
  importance("", null, "", "a"), importance("", null, "", "b"), importance("", null, "", "d"),
];
const TERMS: [string, string][] = [
  ["The game", "Two teams of five. One side attacks and tries to plant a bomb, the other defends. They swap sides halfway."],
  ["Map and round", "A match is played on one or more maps (arenas). A map is won by winning rounds, usually first to 13."],
  ["Best of 1, 3 or 5", "How many maps can be played. Best of 3 means the first team to win 2 maps wins the match."],
  ["Group stage", "The opening phase. Teams are split into groups and the best ones move on."],
  ["Swiss stage", "Teams with the same record play each other; enough wins qualifies, enough losses eliminates."],
  ["Playoffs", "The knockout phase that ends with the champion."],
  ["Upper and lower bracket", "In double elimination, the first loss drops a team to the lower bracket (a second chance). A second loss eliminates it."],
  ["Grand final", "The last match. Its winner takes the tournament."],
  ["LAN", "Played in person on a local network, usually seen as a tougher and more reliable test than online."],
  ["World ranking", "Valve's ranking, built from recent results. #1 is the best placed. Small or new teams may not appear."],
];

export default function Guide() {
  return (
    <>
      <PageHead title="New to Counter-Strike?" lead={<span>What matters, and what the words mean.</span>}><Link className="button" href="/upcoming">See upcoming matches</Link></PageHead>
      <Panel title="How important is a match?">
        <ul className="list">{LEVELS.map((l) => <li key={l.label}><span className="imp" aria-label={`${l.level} of 5`}>{"★".repeat(l.level)}{"☆".repeat(5 - l.level)}</span><div><strong>{l.label}</strong><small>{l.why}</small></div></li>)}</ul>
        <p className="source">Stars come from PandaScore&apos;s event tier; Majors are recognised by name.</p>
      </Panel>
      <Panel title="Words you will see"><ul className="list">{TERMS.map(([t, d]) => <li key={t}><div><strong>{t}</strong><small>{d}</small></div></li>)}</ul></Panel>
    </>
  );
}
