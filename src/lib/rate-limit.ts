/**
 * The address the nearest proxy saw (last entry). Without a reverse proxy a client can forge this header,
 * so the limit is only a real protection behind one.
 */
export const clientKey = (forwardedFor: string | null) => forwardedFor?.split(",").at(-1)?.trim() || "unknown";

/** Fixed window. Returns 0 when allowed, otherwise the seconds until the window resets. */
export function createLimiter(max: number, windowMs: number, maxKeys = 10_000) {
  let start = 0;
  const hits = new Map<string, number>();
  return (key: string, now = Date.now()): number => {
    if (now - start >= windowMs) { start = now; hits.clear(); }
    if (hits.size >= maxKeys && !hits.has(key)) key = "overflow"; // bounded memory under forged addresses
    const n = (hits.get(key) ?? 0) + 1;
    hits.set(key, n);
    return n > max ? Math.max(1, Math.ceil((start + windowMs - now) / 1000)) : 0;
  };
}
