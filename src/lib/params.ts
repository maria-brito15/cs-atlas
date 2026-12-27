export type Search = Promise<Record<string, string | string[] | undefined>>;
export const str = (v: string | string[] | undefined) => ((Array.isArray(v) ? v[0] : v) ?? "").replaceAll("\0", "").trim().slice(0, 80);
export const date = (v: string | string[] | undefined) => {
  const s = str(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : null;
};
export const page = (v: string | string[] | undefined) => Math.min(Math.max(parseInt(str(v), 10) || 1, 1), 10_000);
export const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
