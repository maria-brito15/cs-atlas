const DAY = 86_400_000;
const utc = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const WEEKDAY = fmt({ weekday: "short" }), LONG = fmt({ weekday: "long" }), FULL = fmt({ day: "numeric", month: "short", year: "numeric" }), MONTH = fmt({ month: "short" }), MONTH_YEAR = fmt({ month: "long", year: "numeric" });

/** Today's calendar date where the server runs. */
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

export const daysBetween = (from: string, to: string) => Math.round((utc(to).getTime() - utc(from).getTime()) / DAY);

export function relative(date: string, ref = today()): string {
  const n = daysBetween(ref, date);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  const count = Math.abs(n).toLocaleString("en-US");
  return n > 0 ? `in ${count} days` : `${count} days ago`;
}

export const parts = (d: string) => ({ weekday: WEEKDAY.format(utc(d)), weekdayLong: LONG.format(utc(d)), full: FULL.format(utc(d)), day: utc(d).getUTCDate(), month: MONTH.format(utc(d)), monthYear: MONTH_YEAR.format(utc(d)) });
