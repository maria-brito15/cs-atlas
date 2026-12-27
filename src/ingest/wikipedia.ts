import { sql } from "../lib/db.ts";
import { httpsUrl } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { chunks } from "./store.ts";
import { catalog } from "./catalog.ts";
import type { Provider } from "./provider.ts";

export interface Entry { site?: string; steam?: string; x?: string; twitch?: string; en?: string; pt?: string }
export interface Link { label: string; url: string }

/** Only well-formed values become links. */
export function links(e: Entry): Link[] {
  const handle = (v: string | undefined, base: string) => (v && /^[A-Za-z0-9_.-]{1,64}$/.test(v) ? base + v : null);
  const steam = e.steam && /^\d{17}$/.test(e.steam) ? `https://steamcommunity.com/profiles/${e.steam}` : handle(e.steam, "https://steamcommunity.com/id/");
  return ([["Official site", httpsUrl(e.site)], ["Steam", steam], ["X", handle(e.x, "https://x.com/")], ["Twitch", handle(e.twitch, "https://www.twitch.tv/")]] as const)
    .flatMap(([label, url]) => (url ? [{ label, url }] : []));
}

async function entries(ids: string[]): Promise<Map<string, Entry>> {
  const q = `SELECT ?i ?site ?steam ?x ?twitch ?en ?pt WHERE { VALUES ?i { ${ids.map((i) => "wd:" + i).join(" ")} }
    OPTIONAL { ?i wdt:P856 ?site } OPTIONAL { ?i wdt:P6945 ?steam } OPTIONAL { ?i wdt:P2002 ?x } OPTIONAL { ?i wdt:P5797 ?twitch }
    OPTIONAL { ?a schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?en }
    OPTIONAL { ?b schema:about ?i; schema:isPartOf <https://pt.wikipedia.org/>; schema:name ?pt } }`;
  const r = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), { gapMs: 5000 });
  const out = new Map<string, Entry>();
  for (const row of r.results.bindings) {
    const id = row.i.value.split("/").pop()!;
    const e = out.get(id) ?? {};
    for (const k of ["site", "steam", "x", "twitch", "en", "pt"] as const) e[k] ??= row[k]?.value;
    out.set(id, e);
  }
  return out;
}

/** Article introductions, 20 titles per request (the API's limit for extracts). */
async function intros(lang: string, titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const batch of chunks(titles, 20)) {
    const params = new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "extracts", exintro: "1", explaintext: "1", exlimit: "20", titles: batch.join("|") });
    const r = await getJson<{ query: { pages: { title: string; extract?: string }[] } }>(`https://${lang}.wikipedia.org/w/api.php?${params}`, { gapMs: 1500 });
    for (const p of r.query.pages) if (p.extract) out.set(p.title, p.extract.trim().slice(0, 2500));
  }
  return out;
}

export const wikipedia: Provider = {
  ...catalog.wikipedia,
  async sync() {
    const known = await sql`
      SELECT entity_type type, entity_id id, external_id q FROM external_id WHERE source = 'wikidata' AND confidence <> 'unconfirmed'
      UNION SELECT 'organization', id, wikidata_id FROM organization`;
    const found = new Map<string, Entry>();
    for (const batch of chunks([...new Set(known.map((k) => k.q as string))], 200))
      for (const [q, e] of await entries(batch)) found.set(q, e);
    const texts = new Map<string, Map<string, string>>();
    for (const lang of ["en", "pt"] as const) {
      const titles = [...found.values()].filter((e) => (lang === "en" ? e.en : !e.en && e.pt)).map((e) => e[lang]!);
      texts.set(lang, await intros(lang, titles));
    }
    let summaries = 0, linked = 0;
    for (const k of known) {
      const e = found.get(k.q);
      if (!e) continue;
      const lang = e.en ? "en" : e.pt ? "pt" : null;
      const summary = lang ? texts.get(lang)!.get(e[lang]!) ?? null : null;
      const list = links(e);
      if (!summary && !list.length) continue;
      const row = { entity_type: k.type, entity_id: k.id, summary, lang: summary ? lang : null,
        summary_url: summary ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(e[lang!]!.replaceAll(" ", "_"))}` : null,
        links: sql.json(list as never), fetched_at: new Date() };
      await sql`INSERT INTO profile ${sql(row)} ON CONFLICT (entity_type, entity_id) DO UPDATE SET ${sql(row)}`;
      if (summary) summaries++;
      if (list.length) linked++;
    }
    return { identities: known.length, summaries, withLinks: linked };
  },
};
