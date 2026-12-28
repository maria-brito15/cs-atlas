/** When a source needs refreshing: nothing good for a day, and not tried in the last hour. */
export interface SourceRun { source: string; last_try: Date; last_ok: Date | null; busy?: boolean }

const HOUR = 3_600_000;

export function syncDue(runs: SourceRun[], now = Date.now()): boolean {
  if (!runs.length) return true; // a fresh database
  if (runs.some((r) => r.busy)) return false; // another sync is under way
  return runs.some((r) => now - r.last_try.getTime() >= HOUR && (!r.last_ok || now - r.last_ok.getTime() >= 24 * HOUR));
}
