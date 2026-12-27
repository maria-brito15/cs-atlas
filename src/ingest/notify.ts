/** Email digest for the site's owner. Configured only through environment variables; silent without them. */
import nodemailer from "nodemailer";
import { sql } from "../lib/db.ts";
import { importance } from "../lib/stakes.ts";

export interface Mail { from: string; to: string; subject: string; text: string }
export type Send = (mail: Mail) => Promise<unknown>;

export function mailConfig(env: Record<string, string | undefined> = process.env) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, ALERT_EMAIL_TO: to } = env;
  if (!host || !user || !pass || !to) return null;
  return { host, port: Number(env.SMTP_PORT) || 465, user, pass, to, teams: (env.ALERT_TEAMS ?? "").split(",").map((s) => s.trim()).filter(Boolean) };
}

export async function notify(env: Record<string, string | undefined> = process.env, send?: Send): Promise<number> {
  const c = mailConfig(env);
  if (!c) return 0;
  const rows = await sql`
    SELECT m.id, m.status, m.starts_at, m.score_a, m.score_b, coalesce(a.name, 'TBD') a, coalesce(b.name, 'TBD') b, w.name winner,
      coalesce(s.league, m.event_name, '') league, s.serie, coalesce(s.name, '') stage, s.tier,
      (a.slug = ANY(${c.teams}) OR b.slug = ANY(${c.teams})) IS TRUE followed
    FROM match m LEFT JOIN team a ON a.id = m.team_a LEFT JOIN team b ON b.id = m.team_b LEFT JOIN team w ON w.id = m.winner LEFT JOIN stage s ON s.ps_id = m.stage_id
    WHERE (m.status IN ('scheduled', 'running') AND m.starts_at BETWEEN now() - interval '1 hour' AND now() + interval '24 hours')
       OR (m.status = 'finished' AND m.played_on >= current_date - 1)
    ORDER BY m.starts_at NULLS LAST, m.id`;
  const sent = new Set((await sql`SELECT match_id || ':' || kind k FROM sent_alert`).map((r) => r.k));
  const due = rows.flatMap((m) => {
    const kind = m.status === "finished" ? "result" : "soon";
    const major = importance(m.league, m.serie, m.stage, m.tier).level === 5;
    // results only for followed teams; a Major announces itself
    if (sent.has(`${m.id}:${kind}`) || !(m.followed || (major && kind === "soon"))) return [];
    const event = [m.league, m.stage].filter(Boolean).join(" · ");
    const line = kind === "soon"
      ? `${major ? "[MAJOR] " : ""}${m.a} vs ${m.b}, ${m.starts_at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} (${event})`
      : `${m.a} vs ${m.b}: ${m.winner ?? "no winner"}${m.winner ? " won" : ""}${m.score_a != null ? ` (${m.score_a}-${m.score_b})` : ""} (${event})`;
    return [{ id: m.id as number, kind, line }];
  });
  if (!due.length) return 0;
  const section = (kind: string, title: string) => { const l = due.filter((d) => d.kind === kind).map((d) => `- ${d.line}`); return l.length ? `${title}\n${l.join("\n")}\n\n` : ""; };
  const deliver = send ?? ((mail: Mail) => nodemailer.createTransport({ host: c.host, port: c.port, secure: c.port === 465, requireTLS: true, auth: { user: c.user, pass: c.pass } }).sendMail(mail));
  await deliver({ from: c.user, to: c.to, subject: `CS Atlas: ${due.length} match update${due.length > 1 ? "s" : ""}`,
    text: section("soon", "Coming in the next 24 hours") + section("result", "Results") + "Schedule: PandaScore. Turn these off by removing the SMTP settings from .env.\n" });
  // recorded only after the send succeeds, so a failure is retried
  await sql`INSERT INTO sent_alert ${sql(due.map((d) => ({ match_id: d.id, kind: d.kind })))} ON CONFLICT DO NOTHING`;
  return due.length;
}
