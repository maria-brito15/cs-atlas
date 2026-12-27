export interface Update { id: number; status: string; played_on: string; a: string; b: string; winner: string | null }

export const alertTitle = (r: Update) => (r.status === "finished" ? `${r.a} vs ${r.b}: ${r.winner ?? "no winner"}${r.winner ? " won" : ""}` : `${r.a} vs ${r.b} ${r.status === "running" ? "is live" : "scheduled"}`);

/** One alert per match and status. A first run (seen = null) only records what already exists. */
export function newAlerts(rows: Update[], seen: string[] | null) {
  const key = (r: Update) => `${r.id}:${r.status}`;
  const known = new Set(seen ?? []);
  const fresh = seen ? rows.filter((r) => !known.has(key(r))) : [];
  return { fresh, next: [...new Set([...rows.map(key), ...known])].slice(0, 500) };
}

/** Saved order first, then panels the preference does not know; unknown ids are dropped. */
export function arrange(ids: string[], prefs: { id: string; hidden?: boolean; wide?: boolean }[], off: string[] = []) {
  const kept = prefs.filter((p, i) => ids.includes(p.id) && prefs.findIndex((x) => x.id === p.id) === i);
  return [...kept, ...ids.filter((id) => !kept.some((k) => k.id === id)).map((id) => ({ id, hidden: off.includes(id) }))];
}
