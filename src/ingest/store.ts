import { sql } from "../lib/db.ts";
import { teamKey, nickKey, uniqueSlug } from "../lib/text.ts";

/** In-memory identity index so bulk imports do not query per row. */
export async function identityIndex() {
  const teams = new Map<string, number>(), players = new Map<string, number>();
  const teamSlugs = new Set<string>(), playerSlugs = new Set<string>();
  for (const r of await sql`SELECT id, slug, name_key FROM team ORDER BY id`) { if (!teams.has(r.name_key)) teams.set(r.name_key, r.id); teamSlugs.add(r.slug); }
  for (const r of await sql`SELECT id, slug, nick_key FROM player ORDER BY id`) { if (!players.has(r.nick_key)) players.set(r.nick_key, r.id); playerSlugs.add(r.slug); }
  return {
    teams, players,
    async team(name: string, origin: string): Promise<number> {
      const k = teamKey(name);
      let id = teams.get(k);
      if (id === undefined) {
        [{ id }] = await sql`INSERT INTO team (slug, name, name_key, origin) VALUES (${uniqueSlug(name, teamSlugs)}, ${name}, ${k}, ${origin}) RETURNING id`;
        teams.set(k, id!);
      }
      return id!;
    },
    async player(nick: string, origin: string): Promise<number> {
      const k = nickKey(nick);
      let id = players.get(k);
      if (id === undefined) {
        [{ id }] = await sql`INSERT INTO player (slug, nickname, nick_key, origin) VALUES (${uniqueSlug(nick, playerSlugs)}, ${nick}, ${k}, ${origin}) RETURNING id`;
        players.set(k, id!);
      }
      return id!;
    },
  };
}

export function chunks<T>(rows: T[], size = 1000): T[][] {
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));
}
