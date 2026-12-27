export interface Standing { position: number; points: number; team: string; roster: string[]; details: string | null }
export interface DetailMatch { matchId: number; date: string; opponent: string; won: boolean; lanWin: boolean; roster: string[] }
export interface Detail { team: string; matches: DetailMatch[]; prizes: { date: string; usd: number }[] }

const cells = (line: string) => line.split("|").slice(1, -1).map((c) => c.trim());
const names = (s: string) => s.split(",").map((n) => n.trim()).filter(Boolean);

export function parseStandings(md: string): Standing[] {
  const out: Standing[] = [];
  for (const line of md.split("\n")) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const [pos, points, team, roster, link] = cells(line);
    if (!team || !Number.isFinite(Number(points))) continue;
    out.push({ position: Number(pos), points: Number(points), team, roster: names(roster ?? ""), details: /\]\((details\/[^)]+)\)/.exec(link ?? "")?.[1] ?? null });
  }
  return out;
}

export function parseDetail(md: string): Detail {
  const team = /Team Name:\s*(.+?)<br/.exec(md)?.[1]?.trim();
  if (!team) throw new Error("VRS detail file without a team name (format changed?)");
  const matches: DetailMatch[] = [];
  const prizes: Detail["prizes"] = [];
  let col: Record<string, number> | null = null;
  for (const line of md.split("\n")) {
    if (!line.startsWith("|")) continue;
    const c = cells(line);
    if (c.includes("Match ID")) { col = Object.fromEntries(c.map((n, i) => [n, i])); continue; }
    const prize = /^\d{4}-\d{2}-\d{2}$/.test(c[0] ?? "") && c[2]?.startsWith("$");
    if (prize) { const usd = Number(c[2].replace(/[$,]/g, "")); if (usd > 0) prizes.push({ date: c[0], usd }); continue; }
    if (!col || !/^\d+$/.test(c[col["Match ID"]] ?? "")) continue;
    const date = c[col["Date"]], result = c[col["W/L"]];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (result !== "W" && result !== "L")) continue;
    matches.push({ matchId: Number(c[col["Match ID"]]), date, opponent: c[col["Opponent"]], won: result === "W",
      lanWin: c[col["LAN Wins"]]?.startsWith("1") ?? false, roster: names(c[col["Roster"]] ?? "") });
  }
  return { team, matches, prizes };
}

export interface Side { team: string; roster: string[] }
export interface MergedMatch { id: number; keys: string[]; date: string; sides: [Side, Side]; winner: 0 | 1; lan: true | null }

/**
 * One snapshot lists a match once per ranked side; fold the two together.
 * Identity across snapshots is (date, lineup, result), never the team name: Valve relabels lineups when names change.
 */
export function mergeMatches(details: Detail[], key: (team: string) => string): MergedMatch[] {
  const byId = new Map<number, MergedMatch>();
  for (const d of details) for (const m of d.matches) {
    let row = byId.get(m.matchId);
    if (!row) byId.set(m.matchId, (row = { id: m.matchId, keys: [], date: m.date, lan: null,
      sides: [{ team: d.team, roster: m.roster }, { team: m.opponent, roster: [] }], winner: m.won ? 0 : 1 }));
    else row.sides[key(row.sides[0].team) === key(d.team) ? 0 : 1].roster = m.roster;
    if (m.lanWin) row.lan = true;
  }
  return [...byId].sort(([x], [y]) => x - y).map(([, m]) => {
    m.sides.forEach((side, i) => {
      if (side.roster.length) m.keys.push(`${m.date}:${side.roster.map((n) => n.toLowerCase()).sort().join("+")}:${m.winner === i ? "W" : "L"}`);
    });
    return m;
  });
}
