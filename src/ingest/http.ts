const last = new Map<string, number>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Spaced, retried JSON GET. Never logs headers (they may carry tokens). */
export async function getJson<T>(url: string, opts: { headers?: Record<string, string>; gapMs?: number; retries?: number; fetcher?: typeof fetch } = {}): Promise<T> {
  const { headers = {}, gapMs = 1100, retries = 3, fetcher = fetch } = opts;
  const host = new URL(url).host;
  for (let attempt = 0; ; attempt++) {
    const wait = (last.get(host) ?? 0) + gapMs - Date.now();
    if (wait > 0) await sleep(wait);
    last.set(host, Date.now());
    let res: Response;
    try {
      res = await fetcher(url, { headers: { "User-Agent": "cs-atlas/0.1", Accept: "application/json", ...headers }, signal: AbortSignal.timeout(90_000) });
    } catch (e) {
      if (attempt >= retries) throw e;
      await sleep(gapMs * 2 ** attempt);
      continue;
    }
    if (res.ok) return (await res.json()) as T;
    if (attempt >= retries || (res.status !== 429 && res.status < 500)) throw new Error(`${host} answered HTTP ${res.status}`);
    const after = Number(res.headers.get("retry-after"));
    await sleep(after > 0 ? Math.min(after, 120) * 1000 : gapMs * 2 ** (attempt + 1));
  }
}
