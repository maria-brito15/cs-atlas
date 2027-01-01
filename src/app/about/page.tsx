import Link from "next/link";
import { PageHead, Panel } from "../components/ui.tsx";

export const metadata = { title: "About" };

export default function About() {
  return (
    <>
      <PageHead title="About CS Atlas" lead={<span>Competitive Counter-Strike, explained and connected.</span>}><Link className="button" href="/feedback">Send a suggestion</Link></PageHead>
      <div className="grid">
        <Panel title="What it is">
          <p>A site to follow professional Counter-Strike: what is coming, what is at stake, who is in form, and the story of teams and players. It is made to make sense to someone who has never watched a match.</p>
          <p>It is an independent project, not affiliated with Valve, HLTV or any team or tournament.</p>
        </Panel>
        <Panel title="What you can do">
          <ul>
            <li><Link href="/upcoming">See what is coming</Link> and where each result leads</li>
            <li><Link href="/following">Follow teams and players</Link></li>
            <li><Link href="/analysis">Read our own analysis</Link></li>
            <li><Link href="/guide">Learn the basics</Link></li>
          </ul>
        </Panel>
        <Panel title="Where the data comes from">
          <ul>
            <li>Valve Regional Standings: rankings, past results and lineups (event data for the standings provided by HLTV.org)</li>
            <li>PandaScore: schedule, brackets, broadcasts and team logos</li>
            <li>Wikidata and Wikipedia: biographies and Major map scores (CC BY-SA 4.0)</li>
            <li>Steam: official Counter-Strike news</li>
          </ul>
          <p><Link href="/coverage">What is covered and what is missing</Link></p>
        </Panel>
        <Panel title="Honest limits">
          <p>Coverage is not complete. Information from Wikipedia is unofficial and may be wrong. Estimates are our own calculation, not facts, and are not for betting.</p>
          <p>Individual player statistics are not available from our sources.</p>
          <p>Found a mistake? <Link href="/feedback?kind=wrong-data">Report it</Link>.</p>
        </Panel>
        <Panel title="Who made it">
          <p>Developed by <a href="https://dudabrito.netlify.app/" rel="noopener">Duda P. Brito</a>.</p>
        </Panel>
      </div>
    </>
  );
}
