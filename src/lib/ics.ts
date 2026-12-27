const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n|\r/g, "\\n").replace(/[;,]/g, "\\$&");
const day = (d: string) => d.replaceAll("-", "");
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const nextDay = (d: string) => new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10);

export interface IcsItem { uid: string; title: string; start: Date | string; end?: string | null }

export function toIcs(items: IcsItem[], now = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//cs-atlas//EN"];
  for (const i of items) {
    lines.push("BEGIN:VEVENT", `UID:${i.uid}@cs-atlas`, `DTSTAMP:${stamp(now)}`, `SUMMARY:${esc(i.title)}`);
    if (typeof i.start === "string") lines.push(`DTSTART;VALUE=DATE:${day(i.start)}`, `DTEND;VALUE=DATE:${day(nextDay(i.end ?? i.start))}`);
    else lines.push(`DTSTART:${stamp(i.start)}`, "DURATION:PT2H");
    lines.push("END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].join("\r\n");
}
