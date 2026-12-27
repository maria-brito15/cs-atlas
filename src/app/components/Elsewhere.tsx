import { Panel, Source } from "./ui.tsx";

const WHAT = {
  player: "rating, kills and deaths, weapons, equipment and full career",
  team: "map statistics, player ratings and the full tournament record",
  match: "the scoreboard, player statistics, map vetoes and demos",
  organization: "history, earnings and past rosters",
  event: "full brackets, participants and prizes",
};

/** Outbound links only: these sites' terms do not allow copying their pages into ours. */
export function Elsewhere({ kind, query, direct = [] }: { kind: keyof typeof WHAT; query: string; direct?: { label: string; url: string }[] }) {
  const q = encodeURIComponent(query);
  const links = [
    ...direct,
    { label: "Search on Liquipedia", url: `https://liquipedia.net/counterstrike/index.php?search=${q}` },
    { label: "Search on HLTV", url: `https://www.hltv.org/search?query=${q}` },
  ];
  return (
    <Panel title="More on other sites">
      <p>Not available here: {WHAT[kind]}. You can find it on:</p>
      <ul className="chips">{links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></li>)}</ul>
      <Source>Liquipedia is the community wiki of esports; HLTV is the main Counter-Strike statistics site. They open in a new tab.</Source>
    </Panel>
  );
}
