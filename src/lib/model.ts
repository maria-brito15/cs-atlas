/**
 * Player-based Elo. Ratings belong to players, a lineup is their average, so roster changes and renamed teams
 * carry their history with them. An estimate from past winners only: no maps, stand-in news or motivation.
 */
export interface Played { date: string; a: number[]; b: number[]; aWon: boolean; rankA: number | null; rankB: number | null }
export const START = 1500, MIN_GAMES = 10;
export const winChance = (ra: number, rb: number) => 1 / (1 + 10 ** ((rb - ra) / 400));

export interface Test { matches: number; accuracy: number; brier: number; rankMatches: number; rankAccuracy: number; modelOnRanked: number }

/** Replays matches in date order, predicting each before learning from it. Scores only predictions on/after `testFrom`. */
export function replay(matches: Played[], k: number, testFrom = "9999") {
  const rating = new Map<number, number>(), games = new Map<number, number>();
  const avg = (p: number[]) => p.reduce((s, x) => s + (rating.get(x) ?? START), 0) / p.length;
  const seen = (p: number[]) => p.reduce((s, x) => s + (games.get(x) ?? 0), 0) / p.length;
  let n = 0, hit = 0, sq = 0, rn = 0, rankHit = 0, modelHit = 0;
  for (const m of matches) {
    if (!m.a.length || !m.b.length) continue;
    const p = winChance(avg(m.a), avg(m.b));
    if (m.date >= testFrom && seen(m.a) >= MIN_GAMES && seen(m.b) >= MIN_GAMES) {
      n++; hit += (p >= 0.5) === m.aWon ? 1 : 0; sq += (p - (m.aWon ? 1 : 0)) ** 2;
      if (m.rankA !== null && m.rankB !== null) { rn++; rankHit += (m.rankA < m.rankB) === m.aWon ? 1 : 0; modelHit += (p >= 0.5) === m.aWon ? 1 : 0; }
    }
    const delta = k * ((m.aWon ? 1 : 0) - p);
    for (const [side, sign] of [[m.a, 1], [m.b, -1]] as const) for (const x of side) {
      rating.set(x, (rating.get(x) ?? START) + sign * delta);
      games.set(x, (games.get(x) ?? 0) + 1);
    }
  }
  const test: Test = { matches: n, accuracy: n ? hit / n : 0, brier: n ? sq / n : 0, rankMatches: rn, rankAccuracy: rn ? rankHit / rn : 0, modelOnRanked: rn ? modelHit / rn : 0 };
  return { rating, games, avg, test };
}

export interface Side { name: string; rating: number; games: number; lastPlayed: string; form: boolean[] }
export interface Estimate { chanceA: number; confidence: "low" | "medium" | "high"; reasons: string[] }

export function estimate(a: Side | null, b: Side | null, h2h: { a: number; b: number }, today: string): Estimate | null {
  if (!a || !b || a.games < MIN_GAMES || b.games < MIN_GAMES) return null;
  const chanceA = winChance(a.rating, b.rating);
  const age = (s: Side) => (Date.parse(today) - Date.parse(s.lastPlayed)) / 86_400_000;
  const stale = Math.max(age(a), age(b)) > 60, thin = Math.min(a.games, b.games) < 25;
  const gap = Math.abs(chanceA - 0.5);
  const confidence = stale || thin ? "low" : gap > 0.2 ? "high" : "medium";
  const [fav, other] = chanceA >= 0.5 ? [a, b] : [b, a];
  const reasons: string[] = [];
  const diff = Math.round(fav.rating - other.rating);
  reasons.push(diff < 25 ? "Our ratings put the two teams almost level." : `${fav.name} rates ${diff} points higher from past results.`);
  const wins = (s: Side) => s.form.filter(Boolean).length;
  if (a.form.length && b.form.length) reasons.push(`Recent form: ${a.name} won ${wins(a)} of ${a.form.length}, ${b.name} ${wins(b)} of ${b.form.length}.`);
  reasons.push(h2h.a + h2h.b ? `Past meetings: ${a.name} ${h2h.a}, ${b.name} ${h2h.b}.` : "They have no recorded meeting.");
  if (stale) reasons.push("One team has no result in over 60 days, so treat this with care.");
  else if (thin) reasons.push("One team has few recorded matches, so treat this with care.");
  return { chanceA, confidence, reasons };
}
