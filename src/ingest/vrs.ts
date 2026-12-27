import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "../lib/db.ts";
import { teamKey } from "../lib/text.ts";
import { parseStandings, parseDetail, mergeMatches } from "./vrs-parse.ts";
import { identityIndex, chunks } from "./store.ts";
import { catalog } from "./catalog.ts";
import type { Provider, Stats } from "./provider.ts";

const REPO = "https://github.com/ValveSoftware/counter-strike_regional_standings";
const REGIONS = ["global", "europe", "americas", "asia"];

function checkout(): string {
  if (process.env.VRS_DIR) return process.env.VRS_DIR;
  const dir = join(process.cwd(), "data", "vrs");
  const args = existsSync(join(dir, ".git")) ? ["-C", dir, "pull", "--ff-only", "--quiet"] : ["clone", "--depth", "1", "--quiet", REPO, dir];
  execFileSync("git", args, { stdio: "pipe" });
  return dir;
}

export async function importVrs(root: string): Promise<Stats> {
  const live = join(root, "live");
  const snapshots: { year: string; date: string }[] = [];
  for (const year of readdirSync(live).sort())
    for (const f of readdirSync(join(live, year))) {
      const m = /^standings_global_(\d{4}_\d{2}_\d{2})\.md$/.exec(f);
      if (m) snapshots.push({ year, date: m[1] });
    }
  snapshots.sort((a, b) => a.date.localeCompare(b.date));
  const done = new Set((await sql`SELECT unit FROM import_checkpoint WHERE source = 'vrs'`).map((r) => r.unit));
  const ids = await identityIndex();
  const stats: Stats = { snapshots: 0, skipped: 0, badFiles: 0 };

  for (const { year, date } of snapshots) {
    if (done.has(date)) { stats.skipped++; continue; }
    const asOf = date.replaceAll("_", "-");
    const base = join(live, year);
    const url = (file: string) => `${REPO}/blob/main/live/${year}/${file}`;

    const ranking: { source: string; region: string; as_of: string; position: number; team_id: number; points: number; roster: string[]; source_url: string }[] = [];
    for (const region of REGIONS) {
      const file = `standings_${region}_${date}.md`;
      if (!existsSync(join(base, file))) continue;
      for (const s of parseStandings(readFileSync(join(base, file), "utf8")))
        ranking.push({ source: "vrs", region, as_of: asOf, position: s.position, team_id: await ids.team(s.team, "vrs"), points: s.points, roster: s.roster, source_url: url(file) });
    }

    const details = [];
    const dir = join(base, "details", date);
    for (const f of existsSync(dir) ? readdirSync(dir) : []) {
      try { details.push(parseDetail(readFileSync(join(dir, f), "utf8"))); }
      catch { stats.badFiles++; }
    }

    const merged = mergeMatches(details, teamKey);
    // resolve identities outside the transaction (the index inserts on the main connection)
    type Ident = { team: number; players: number[] };
    const resolved: (ReturnType<typeof mergeMatches>[number] & { ids: Ident[] })[] = [];
    for (const m of merged) {
      const sides: Ident[] = [];
      for (const side of m.sides) {
        const team = await ids.team(side.team, "vrs");
        const players: number[] = [];
        for (const nick of side.roster) players.push(await ids.player(nick, "vrs"));
        sides.push({ team, players });
      }
      if (sides[0].team !== sides[1].team && m.keys.length) resolved.push({ ...m, ids: sides });
    }

    const prizes: { team_id: number; won_on: string; usd: number }[] = [];
    for (const d of details) {
      const team_id = await ids.team(d.team, "vrs");
      for (const p of d.prizes) prizes.push({ team_id, won_on: p.date, usd: p.usd });
    }

    let added = 0;
    await sql.begin(async (tx) => {
      for (const c of chunks(ranking)) await tx`INSERT INTO ranking_entry ${tx(c)} ON CONFLICT DO NOTHING`;
      const known = new Map<string, number[]>();
      for (const r of await tx`SELECT key, match_id FROM match_key WHERE key = ANY(${resolved.flatMap((m) => m.keys)})`)
        (known.get(r.key) ?? known.set(r.key, []).get(r.key)!).push(r.match_id);
      const candidates = [...new Set([...known.values()].flat())];
      const old = new Map((await tx`SELECT id, team_a, team_b, lan FROM match WHERE id = ANY(${candidates})`).map((r) => [r.id, r]));
      const oldSides = new Map<number, Map<number, number>>(); // match id -> player id -> previous team id
      for (const r of await tx`SELECT match_id, player_id, team_id FROM match_player WHERE match_id = ANY(${candidates})`)
        (oldSides.get(r.match_id) ?? oldSides.set(r.match_id, new Map()).get(r.match_id)!).set(r.player_id, r.team_id);

      // The same opponent: most of the lineup is shared, or (lineup unknown) the listed team is the same.
      const sameSide = (id: number, side: { team: number; players: number[] }) =>
        side.players.filter((p) => oldSides.get(id)?.has(p)).length >= 3 || old.get(id)!.team_a === side.team || old.get(id)!.team_b === side.team;

      const fresh: any[] = [], updates: any[] = [], former = new Map<string, object>();
      const claimed = new Set<number>(), target = new Map<(typeof resolved)[number], number | string>();
      const rowOf = (m: (typeof resolved)[number]) => ({ team_a: m.ids[0].team, team_b: m.ids[1].team,
        winner: m.ids[m.winner].team, lan: m.lan, source_url: url(`standings_global_${date}.md`) });
      for (const m of resolved) {
        const id = m.keys.flatMap((k) => known.get(k) ?? []).find((x) => !claimed.has(x) && m.ids.every((s) => sameSide(x, s)));
        if (id === undefined) {
          const dedup_key = `vrs:${date}:${m.id}`;
          target.set(m, dedup_key);
          fresh.push({ dedup_key, played_on: m.date, status: "finished", origin: "vrs", ...rowOf(m) });
          continue;
        }
        claimed.add(id);
        target.set(m, id);
        updates.push({ id, ...rowOf(m), lan: m.lan ?? old.get(id)!.lan ?? null });
        for (const side of m.ids) {
          const before = side.players.map((p) => oldSides.get(id)?.get(p)).find((t) => t !== undefined);
          if (before !== undefined && before !== side.team) former.set(`${side.team}:${before}`, { team_id: side.team, former_id: before, seen_on: asOf });
        }
      }
      added = fresh.length;
      const inserted = new Map<string, number>();
      for (const c of chunks(fresh)) for (const r of await tx`INSERT INTO match ${tx(c as any)} RETURNING id, dedup_key`) inserted.set(r.dedup_key, r.id);
      for (const c of chunks(updates))
        await tx`UPDATE match SET team_a = u.team_a, team_b = u.team_b, winner = u.winner, lan = u.lan, source_url = u.source_url, verified_at = now()
          FROM jsonb_to_recordset(${tx.json(c)}) AS u(id int, team_a int, team_b int, winner int, lan boolean, source_url text) WHERE match.id = u.id`;

      const keyRows: { key: string; match_id: number }[] = [], rows: { match_id: number; player_id: number; team_id: number }[] = [];
      const stale: { m: number; t: number }[] = [];
      for (const [m, t] of target) {
        const id = typeof t === "number" ? t : inserted.get(t)!;
        for (const key of m.keys) keyRows.push({ key, match_id: id });
        for (const side of m.ids) {
          if (!side.players.length) continue;
          const before = side.players.map((p) => oldSides.get(id)?.get(p)).find((x) => x !== undefined) ?? side.team;
          stale.push({ m: id, t: before });
        }
        for (const side of m.ids) for (const player_id of side.players) rows.push({ match_id: id, player_id, team_id: side.team });
      }
      for (const c of chunks(keyRows, 5000)) await tx`INSERT INTO match_key ${tx(c)} ON CONFLICT DO NOTHING`;
      for (const c of chunks(stale))
        await tx`DELETE FROM match_player mp USING jsonb_to_recordset(${tx.json(c)}) AS s(m int, t int) WHERE mp.match_id = s.m AND mp.team_id = s.t`;
      const unique = [...new Map(rows.map((r) => [`${r.match_id}:${r.player_id}`, r])).values()];
      for (const c of chunks(unique, 5000)) await tx`INSERT INTO match_player ${tx(c)} ON CONFLICT (match_id, player_id) DO UPDATE SET team_id = EXCLUDED.team_id`;
      for (const c of chunks([...former.values()])) await tx`INSERT INTO team_former ${tx(c as any)} ON CONFLICT DO NOTHING`;
      for (const c of chunks(prizes, 5000)) await tx`INSERT INTO team_prize ${tx(c)} ON CONFLICT DO NOTHING`;
      await tx`INSERT INTO import_checkpoint (source, unit) VALUES ('vrs', ${date})`;
    });
    stats.snapshots++;
    console.log(`vrs ${asOf}: ${ranking.length} ranking rows, ${added} new of ${resolved.length} matches`);
  }

  // Same nickname playing for two different teams on one day means two people may share it.
  await sql`UPDATE player SET uncertain = true WHERE id IN (
    SELECT mp.player_id FROM match_player mp JOIN match m ON m.id = mp.match_id
    GROUP BY mp.player_id, m.played_on HAVING count(DISTINCT mp.team_id) > 1)`;
  await sql`UPDATE player p SET last_team = x.team_id, last_seen = x.played_on FROM (
    SELECT DISTINCT ON (mp.player_id) mp.player_id, mp.team_id, m.played_on FROM match_player mp JOIN match m ON m.id = mp.match_id
    ORDER BY mp.player_id, m.played_on DESC, m.id DESC) x WHERE p.id = x.player_id`;
  return stats;
}

export const vrs: Provider = {
  ...catalog.vrs,
  sync: () => importVrs(checkout()),
};
