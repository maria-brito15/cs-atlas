import { sql } from "../lib/db.ts";
import { nickKey, teamKey } from "../lib/text.ts";

export interface PsPlayer { name: string; first_name?: string | null; last_name?: string | null; image_url?: string | null; current_team?: { name: string } | null }
export interface Known { id: number; nickname: string; real_name: string | null; team: string | null }

const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]/g, "");

/** One photo per player, only when exactly one entry agrees on the nickname and on the team or the real name. */
export function matchPhotos(source: PsPlayer[], ours: Known[]): { id: number; url: string }[] {
  const byNick = Map.groupBy(source.filter((p) => p.image_url?.startsWith("https://cdn-api.pandascore.co/")), (p) => nickKey(p.name));
  return ours.flatMap((o) => {
    const found = (byNick.get(nickKey(o.nickname)) ?? []).filter((p) =>
      (o.team && p.current_team && teamKey(p.current_team.name) === teamKey(o.team)) ||
      (o.real_name && p.first_name && p.last_name && plain(o.real_name) === plain(p.first_name + p.last_name)));
    return found.length === 1 ? [{ id: o.id, url: found[0].image_url! }] : [];
  });
}

export async function syncPhotos(get: (page: number) => Promise<PsPlayer[]>): Promise<number> {
  const [done] = await sql`SELECT 1 FROM import_checkpoint WHERE source = 'pandascore' AND unit = 'photos' AND done_at > now() - interval '7 days'`;
  if (done) return 0;
  const all: PsPlayer[] = [];
  for (let page = 1; page <= 300; page++) {
    const list = await get(page);
    all.push(...list);
    if (list.length < 100) break;
  }
  const ours = await sql<Known[]>`SELECT p.id, p.nickname, p.real_name, t.name team FROM player p LEFT JOIN team t ON t.id = p.last_team WHERE NOT p.uncertain`;
  const found = matchPhotos(all, ours);
  for (const f of found) await sql`UPDATE player SET photo_url = ${f.url} WHERE id = ${f.id}`;
  await sql`INSERT INTO import_checkpoint (source, unit) VALUES ('pandascore', 'photos') ON CONFLICT (source, unit) DO UPDATE SET done_at = now()`;
  return found.length;
}
