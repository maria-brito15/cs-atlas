/** Short factual paragraph written from our own records, for profiles with or without an article. */
const pctOf = (w: number, n: number) => Math.round((w / n) * 100);
const list = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function teamSummary(t: { name: string; played: number; won: number; lanWon: number; rank: number | null; lineup: string[] }) {
  if (!t.played) return `We have no recorded match for ${t.name} yet.`;
  return [
    `${t.name} has won ${t.won} of ${t.played} recorded matches (${pctOf(t.won, t.played)}%), ${t.lanWon} of the wins in person.`,
    t.rank ? `Valve's latest ranking places the team #${t.rank} in the world.` : "The team is not in Valve's latest world ranking.",
    t.lineup.length ? `In its latest recorded match it played ${list(t.lineup)}.` : "",
  ].filter(Boolean).join(" ");
}

export function playerSummary(p: { name: string; played: number; won: number; teams: string[]; latest: string | null }) {
  if (!p.played) return `We have no recorded match for ${p.name} yet.`;
  return [
    `${p.name} has played ${p.played} recorded matches and won ${p.won} of them (${pctOf(p.won, p.played)}%).`,
    p.latest ? `The most recent one was for ${p.latest}.` : "",
    p.teams.length > 1 ? `Lineups show ${p.teams.length} teams: ${list(p.teams.slice(0, 5))}${p.teams.length > 5 ? " among them" : ""}.` : "",
  ].filter(Boolean).join(" ");
}
