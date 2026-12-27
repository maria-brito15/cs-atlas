import { sql } from "../lib/db.ts";
import { replay, type Played } from "../lib/model.ts";
import { chunks } from "./store.ts";

/** Rebuilds our ratings. Input is Valve results only: PandaScore's terms bar using its data for odds-like products. */
export async function analyze() {
  const rows = await sql`SELECT m.id, m.played_on d, m.team_a, m.team_b, m.winner = m.team_a a_won,
      array_agg(mp.player_id) FILTER (WHERE mp.team_id = m.team_a) a, array_agg(mp.player_id) FILTER (WHERE mp.team_id = m.team_b) b
    FROM match m JOIN match_player mp ON mp.match_id = m.id WHERE m.origin = 'vrs' AND m.winner IS NOT NULL
    GROUP BY m.id ORDER BY m.played_on, m.id`;
  if (!rows.length) return { rated: 0 };
  // the last published ranking before each match, so the baseline never sees the future either
  const snapshots = await sql`SELECT as_of, team_id, min(position)::int position FROM ranking_entry WHERE region = 'global' GROUP BY as_of, team_id ORDER BY as_of`;
  const byDate = [...Map.groupBy(snapshots, (s) => s.as_of as string)].map(([d, l]) => [d, new Map(l.map((s) => [s.team_id, s.position as number]))] as const);
  let at = -1;
  const matches: Played[] = rows.map((r) => {
    while (byDate[at + 1] && byDate[at + 1][0] < r.d) at++;
    const ranks = byDate[at]?.[1];
    return { date: r.d, a: r.a ?? [], b: r.b ?? [], aWon: r.a_won, rankA: ranks?.get(r.team_a) ?? null, rankB: ranks?.get(r.team_b) ?? null };
  });

  // choose K on an earlier window, report on the latest one that played no part in the choice
  const back = (months: number) => { const d = new Date(matches.at(-1)!.date); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };
  const tuneFrom = back(12), testFrom = back(6);
  const earlier = matches.filter((m) => m.date < testFrom);
  const k = [16, 24, 32, 48, 64].map((k) => ({ k, brier: replay(earlier, k, tuneFrom).test.brier })).sort((x, y) => x.brier - y.brier)[0].k;
  const final = replay(matches, k, testFrom);

  const latest = await sql`SELECT DISTINCT ON (t) t, m.id, m.played_on d,
      (SELECT array_agg(player_id) FROM match_player WHERE match_id = m.id AND team_id = t) players,
      count(*) OVER (PARTITION BY t)::int games
    FROM match m CROSS JOIN LATERAL (VALUES (m.team_a), (m.team_b)) v(t) WHERE m.origin = 'vrs' AND m.winner IS NOT NULL ORDER BY t, m.played_on DESC, m.id DESC`;
  const ratings = latest.filter((l) => l.players?.length).map((l) => ({ team_id: l.t, rating: final.avg(l.players), games: l.games, last_played: l.d }));
  const report = { ...final.test, k, testFrom, testTo: matches.at(-1)!.date };
  await sql.begin(async (tx) => {
    await tx`DELETE FROM team_rating`;
    for (const c of chunks(ratings)) await tx`INSERT INTO team_rating ${tx(c)}`;
    await tx`DELETE FROM model_report`;
    await tx`INSERT INTO model_report (report) VALUES (${tx.json(report as never)})`;
  });
  return { rated: ratings.length, ...report };
}
