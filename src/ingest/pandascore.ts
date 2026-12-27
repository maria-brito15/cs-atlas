import { sql } from "../lib/db.ts";
import { httpsUrl } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { identityIndex } from "./store.ts";
import { catalog } from "./catalog.ts";
import type { Provider, Stats } from "./provider.ts";

export interface PsMatch {
  id: number; status: string; begin_at: string | null; scheduled_at: string | null; winner_id: number | null;
  opponents: { opponent: { id: number; name: string } }[];
  results: { team_id: number; score: number }[];
  league?: { name: string } | null; serie?: { full_name: string } | null;
  streams_list?: { raw_url: string; main: boolean }[];
}
const STATUS: Record<string, string> = { not_started: "scheduled", running: "running", finished: "finished", canceled: "canceled", postponed: "scheduled" };

export async function savePandaMatches(list: PsMatch[]): Promise<number> {
  const ids = await identityIndex();
  let saved = 0;
  for (const m of list) {
    const [a, b] = (m.opponents ?? []).map((o) => o.opponent);
    const at = m.begin_at ?? m.scheduled_at;
    const status = STATUS[m.status];
    if (!a || !b || !at || !status) continue; // TBD opponents or unknown state: nothing truthful to store
    const ta = await ids.team(a.name, "pandascore"), tb = await ids.team(b.name, "pandascore");
    if (ta === tb) continue;
    const score = (id: number) => (status === "scheduled" ? null : m.results?.find((r) => r.team_id === id)?.score ?? null);
    const row = {
      dedup_key: `pandascore:${m.id}`, played_on: at.slice(0, 10), starts_at: at, status, team_a: ta, team_b: tb,
      winner: m.winner_id === a.id ? ta : m.winner_id === b.id ? tb : null, score_a: score(a.id), score_b: score(b.id),
      event_name: [m.league?.name, m.serie?.full_name].filter(Boolean).join(" ") || null,
      stream_url: httpsUrl((m.streams_list?.find((s) => s.main) ?? m.streams_list?.[0])?.raw_url), origin: "pandascore", verified_at: new Date(),
    };
    await sql`INSERT INTO match ${sql(row as any)} ON CONFLICT (dedup_key) DO UPDATE SET ${sql(row as any)}`;
    saved++;
  }
  return saved;
}

export const pandascore: Provider = {
  ...catalog.pandascore,
  async sync() {
    const stats: Stats = {};
    for (const scope of ["upcoming", "running", "past"]) {
      const list = await getJson<PsMatch[]>(`https://api.pandascore.co/csgo/matches/${scope}?per_page=100`,
        { headers: { Authorization: `Bearer ${process.env.PANDASCORE_TOKEN}` }, gapMs: 4000 });
      stats[scope] = await savePandaMatches(list);
    }
    return stats;
  },
};
