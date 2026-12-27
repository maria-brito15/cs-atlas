const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Comparison key for team names. Deliberately conservative: "Academy", "NXT" etc. stay significant. */
export const teamKey = (name: string) =>
  plain(name).replace(/^team\s+/, "").replace(/\s+(e-?sports)$/, "").replace(/[^\p{L}\p{N}]+/gu, "") || plain(name);

export const nickKey = (nick: string) => plain(nick);

export const slugify = (s: string) => plain(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "x";

/** Returns a slug not yet in `taken`, and records it. */
export function uniqueSlug(name: string, taken: Set<string>): string {
  const base = slugify(name);
  let s = base;
  for (let i = 2; taken.has(s); i++) s = `${base}-${i}`;
  taken.add(s);
  return s;
}

export const httpsUrl = (u: unknown): string | null => {
  if (typeof u !== "string") return null;
  try { const p = new URL(u); return p.protocol === "https:" || p.protocol === "http:" ? p.href : null; } catch { return null; }
};

/** Wikidata stores year-only dates as 1 January; showing only the year never claims precision we may not have. */
export const approxDate = (d: string) => (d.endsWith("-01-01") ? d.slice(0, 4) : d);
