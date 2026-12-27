import { sql } from "./db.ts";
import { matches, moves, playerStints, record, teamRankHistory, upcoming } from "./queries.ts";
import { today } from "./dates.ts";
import type { Item } from "../app/components/Timeline.tsx";

export interface Profile { kind: "team" | "player"; slug: string; name: string; rank: number | null; played: number; won: number; team: string | null; items: Item[] }

const vs = (a: string | null, b: string | null) => `${a ?? "TBD"} vs ${b ?? "TBD"}`;

export async function profile(kind: "team" | "player", slug: string): Promise<Profile | null> {
  const [row] = kind === "team"
    ? await sql`SELECT id, slug, name, id team_id FROM team WHERE slug = ${slug}`
    : await sql`SELECT id, slug, nickname name, last_team team_id FROM player WHERE slug = ${slug}`;
  if (!row) return null;
  const own = { [kind]: row.id as number };
  const [rec, games, changes, soon, history, stints, honours, current] = await Promise.all([
    record(own), matches({ ...own, limit: 10 }), moves({ ...own, limit: 20 }), upcoming(30),
    row.team_id ? teamRankHistory(row.team_id) : [],
    kind === "player" ? playerStints(row.id) : [],
    kind === "player" ? sql`SELECT DISTINCT name, year, source_url FROM award WHERE entity_type = 'player' AND entity_id = ${row.id} AND year IS NOT NULL` : [],
    sql`SELECT name, slug FROM team WHERE id = ${row.team_id}`,
  ]);
  const [{ d: published }] = await sql`SELECT max(as_of) d FROM ranking_entry WHERE region = 'global'`;
  const who = row.name as string;
  const items: Item[] = [];
  // announced matches have no lineup, so a player's are those of the team they last played for
  for (const m of soon.filter((m) => [m.team_a, m.team_b].includes(row.team_id)))
    items.push({ date: today(m.starts_at!), type: "next", who, text: `Plays ${vs(m.a_name, m.b_name)}`, href: `/matches/${m.id}` });
  for (const g of games) {
    // for a player, the side they played on in that match
    const mine = kind === "team" ? row.id : (await sql`SELECT team_id FROM match_player WHERE match_id = ${g.id} AND player_id = ${row.id}`)[0]?.team_id;
    items.push({ date: g.played_on, type: g.winner === mine ? "win" : "loss", who, text: `${g.winner === mine ? "Won" : "Lost"}: ${vs(g.a_name, g.b_name)}`, href: `/matches/${g.id}` });
  }
  for (const c of changes) items.push({ date: c.first_at_to, type: "move", who, text: `${c.player} moved from ${c.from_name} to ${c.to_name}`, href: `/players/${c.player_slug}` });
  if (kind === "team") {
    for (let i = 1; i < history.length; i++) {
      const [was, now] = [history[i - 1].position, history[i].position];
      if (was !== now) items.push({ date: history[i].as_of, type: "rank", who, text: `World ranking ${now < was ? "up" : "down"} from #${was} to #${now}`, href: "/rankings" });
    }
  } else {
    for (const s of stints) items.push({ date: s.first_seen, type: "move", who, text: `First recorded match for ${s.name}`, href: `/teams/${s.slug}` });
    for (const a of honours) items.push({ date: `${a.year}-01-01`, type: "award", who, text: a.name, href: a.source_url });
  }
  const latest = history.at(-1);
  return {
    kind, slug, name: who, played: rec.played, won: rec.won, team: kind === "player" ? current[0]?.name ?? null : null,
    rank: latest && latest.as_of === published ? latest.position : null,
    items: items.sort((a, b) => b.date.localeCompare(a.date)),
  };
}
