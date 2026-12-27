import { sql } from "../../lib/db.ts";
import { Panel, Source } from "./ui.tsx";

export async function About({ type, id, written }: { type: "player" | "team" | "organization" | "event"; id: number; written?: string }) {
  const [p] = await sql`SELECT summary, summary_url, lang, links FROM profile WHERE entity_type = ${type} AND entity_id = ${id}`;
  if (!p && !written) return null;
  return (
    <Panel title="About">
      {written && <p>{written}</p>}
      {p?.summary && (
        <>
          <div className="prose" lang={p.lang}>{p.summary.split("\n").filter(Boolean).map((t: string, i: number) => <p key={i}>{t}</p>)}</div>
          <Source>From <a href={p.summary_url} rel="noopener noreferrer">Wikipedia{p.lang === "pt" ? " (Portuguese)" : ""}</a>, licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener noreferrer">CC BY-SA 4.0</a>.</Source>
        </>
      )}
      {p?.links.length > 0 && <ul className="chips">{p.links.map((l: { label: string; url: string }) => <li key={l.url}><a href={l.url} rel="noopener noreferrer">{l.label} ↗</a></li>)}</ul>}
    </Panel>
  );
}
