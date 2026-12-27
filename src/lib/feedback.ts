import { sql } from "./db.ts";

export const KINDS = { suggestion: "Suggestion", problem: "Something is broken", "wrong-data": "Wrong information", other: "Other" };
export type Result = "sent" | "short" | "full";
const DAILY_CAP = 200;

/** Stores one message. A filled `website` field means a bot: it is told "sent" and nothing is kept. */
export async function saveFeedback(f: { kind: string; message: string; contact: string; website: string }): Promise<Result> {
  if (f.website) return "sent";
  const message = f.message.replaceAll("\0", "").trim().slice(0, 2000);
  if (message.length < 10) return "short";
  const [{ n }] = await sql`SELECT count(*)::int n FROM feedback WHERE sent_at > now() - interval '1 day'`;
  if (n >= DAILY_CAP) return "full";
  const kind = Object.hasOwn(KINDS, f.kind) ? f.kind : "other";
  await sql`INSERT INTO feedback (kind, message, contact) VALUES (${kind}, ${message}, ${f.contact.replaceAll("\0", "").trim().slice(0, 120) || null})`;
  return "sent";
}
