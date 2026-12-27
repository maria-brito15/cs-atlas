import { sql } from "../lib/db.ts";
import { teamKey } from "../lib/text.ts";
import { analyze } from "./analyze.ts";
import { chunks } from "./store.ts";

export interface Appearance { team: number; date: string }
export interface Move { from: number; to: number; lastAtFrom: string; firstAtTo: string }

/**
 * Moves between stints of at least `min` matches (date-ordered input). Shorter spells are stand-ins and are ignored.
 * `sameLineup` marks team pairs that are one lineup under two names, which is not a move.
 */
export function findMoves(apps: Appearance[], sameLineup: (a: number, b: number) => boolean, min = 3): Move[] {
  const runs: { team: number; first: string; last: string; n: number }[] = [];
  for (const a of apps) {
    const r = runs.at(-1);
    if (r && r.team === a.team) { r.last = a.date; r.n++; }
    else runs.push({ team: a.team, first: a.date, last: a.date, n: 1 });
  }
  const out: Move[] = [];
  let prev: (typeof runs)[number] | undefined;
  for (const r of runs) {
    if (r.n < min) continue;
    if (prev && prev.team !== r.team && !sameLineup(prev.team, r.team) && r.first > prev.last)
      out.push({ from: prev.team, to: r.team, lastAtFrom: prev.last, firstAtTo: r.first });
    prev = r;
  }
  return out;
}

// Sub-team naming used to attach squads to an organization; anything else must match the name exactly.
const SQUAD = /\s+(academy|junior|juniors|nxt|young|youngsters|fe|female|impact|white|black|rising|talent|sparta|prodigy)$/i;
export function orgFor(teamName: string, orgs: Map<string, number>): { id: number; how: "same-name" | "name-pattern" } | null {
  const same = orgs.get(teamKey(teamName));
  if (same !== undefined) return { id: same, how: "same-name" };
  const base = teamName.replace(SQUAD, "");
  const id = base === teamName ? undefined : orgs.get(teamKey(base));
  return id === undefined ? null : { id, how: "name-pattern" };
}

/**
 * A result can arrive first from PandaScore and later from Valve. Keep one row: Valve's (it has lineups),
 * with PandaScore's score and event name. Pairs are one-to-one so real rematches survive. Safe to repeat.
 */
export async function mergeSources(): Promise<number> {
  return sql.begin(async (tx) => {
    const pairs = await tx`SELECT p.id p, v.id v, p.team_a = v.team_a same_order, p.score_a, p.score_b, p.event_name, p.games::text games
      FROM match p JOIN match v ON v.origin = 'vrs' AND v.winner = p.winner AND v.played_on BETWEEN p.played_on - 1 AND p.played_on + 1
        AND least(v.team_a, v.team_b) = least(p.team_a, p.team_b) AND greatest(v.team_a, v.team_b) = greatest(p.team_a, p.team_b)
      WHERE p.origin = 'pandascore' AND p.status = 'finished' ORDER BY abs(v.played_on - p.played_on), p.id, v.id`;
    const used = new Set<number>();
    let merged = 0;
    for (const m of pairs) {
      if (used.has(m.p) || used.has(m.v)) continue;
      const [taken] = await tx`SELECT score_a FROM match WHERE id = ${m.v}`;
      // a row that already carries a score was matched earlier; the incoming one is that same match only if nothing else is free
      if (taken.score_a !== null && pairs.some((o) => o.p === m.p && o.v !== m.v && !used.has(o.v))) continue;
      used.add(m.p).add(m.v);
      await tx`UPDATE match SET score_a = ${m.same_order ? m.score_a : m.score_b}, score_b = ${m.same_order ? m.score_b : m.score_a},
        event_name = ${m.event_name}, games = ${m.games}::jsonb WHERE id = ${m.v}`;
      await tx`DELETE FROM match WHERE id = ${m.p}`;
      merged++;
    }
    return merged;
  });
}

export async function derive() {
  const merged = await mergeSources();
  const orgs = new Map<string, number>((await sql`SELECT name_key, id FROM organization`).map((o) => [o.name_key, o.id]));
  const links = (await sql`SELECT id, name FROM team`).flatMap((t) => {
    const o = orgFor(t.name, orgs);
    return o ? [{ team: t.id, org: o.id, how: o.how }] : [];
  });
  const renamed = new Set((await sql`SELECT team_id a, former_id b FROM team_former`).flatMap((r) => [`${r.a}:${r.b}`, `${r.b}:${r.a}`]));
  const rows = await sql`SELECT mp.player_id p, mp.team_id t, m.played_on d FROM match_player mp JOIN match m ON m.id = mp.match_id
    JOIN player pl ON pl.id = mp.player_id WHERE NOT pl.uncertain ORDER BY mp.player_id, m.played_on, m.id`;
  const byPlayer = Map.groupBy(rows, (r) => r.p as number);
  const moves = [...byPlayer].flatMap(([player_id, apps]) =>
    findMoves(apps.map((a) => ({ team: a.t, date: a.d })), (a, b) => renamed.has(`${a}:${b}`))
      .map((m) => ({ player_id, from_team: m.from, to_team: m.to, last_at_from: m.lastAtFrom, first_at_to: m.firstAtTo })));
  await sql.begin(async (tx) => {
    await tx`UPDATE team SET organization_id = NULL, org_link = NULL WHERE organization_id IS NOT NULL`;
    for (const c of chunks(links))
      await tx`UPDATE team SET organization_id = l.org, org_link = l.how FROM jsonb_to_recordset(${tx.json(c)}) AS l(team int, org int, how text) WHERE team.id = l.team`;
    await tx`DELETE FROM roster_move`;
    for (const c of chunks(moves)) await tx`INSERT INTO roster_move ${tx(c)}`;
  });
  const model = await analyze();
  return { model, merged, organizationLinks: links.length, moves: moves.length };
}
