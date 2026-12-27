import { sql } from "../lib/db.ts";
import { teamKey, nickKey, httpsUrl, uniqueSlug } from "../lib/text.ts";
import { getJson } from "./http.ts";
import { identityIndex } from "./store.ts";
import { catalog } from "./catalog.ts";
import type { Provider, Stats } from "./provider.ts";

type Row = Record<string, { value: string } | undefined>;
// Counter-Strike: series, 2000 release, Global Offensive, CS2
const GAMES = "wd:Q15717790 wd:Q163628 wd:Q842146 wd:Q111165107";
// Q300920 is "esports" in general. It only widens the candidate pool; on its own it is never evidence of Counter-Strike.
const ESPORTS = "wd:Q300920";
/** True for an item Wikidata ties to Counter-Strike itself (discipline, or an HLTV player id). */
const isCs = (v: string) => `EXISTS { { ${v} wdt:P641|wdt:P2416 ?cg. VALUES ?cg { ${GAMES} } } UNION { ${v} wdt:P8878 ?hid } }`;

async function query(q: string): Promise<Row[]> {
  const url = "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q);
  const r = await getJson<{ results: { bindings: Row[] } }>(url, { gapMs: 5000 });
  return r.results.bindings;
}
const qid = (r: Row, k: string) => r[k]!.value.split("/").pop()!;
const day = (v?: { value: string }) => (v && /^\d{4}-\d{2}-\d{2}/.test(v.value) ? v.value.slice(0, 10) : null);
const label = (v?: { value: string }) => (v && !/^Q\d+$/.test(v.value) ? v.value : null);
const SERVICE = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,pt". }';

export interface WdPlayer { hltv?: string; id: string; nick: string; realName: string | null; country: string | null; birth: string | null; cs: boolean; teams: { name: string; start: string | null; end: string | null }[] }

/** A nickname alone is not identity: require a team both sources agree on, and exactly one such candidate. */
export function corroborate(candidates: WdPlayer[], localTeamKeys: Set<string>): WdPlayer | null {
  const ok = candidates.filter((c) => c.teams.some((t) => localTeamKeys.has(teamKey(t.name))));
  return ok.length === 1 ? ok[0] : null;
}

export async function fetchPlayers(): Promise<WdPlayer[]> {
  const rows = await query(`SELECT ?p ?pLabel ?nick ?real ?countryLabel ?birth ?teamLabel ?start ?end ?cs ?hltv WHERE {
    { SELECT DISTINCT ?p WHERE { { VALUES ?g { ${GAMES} ${ESPORTS} } ?p wdt:P641 ?g } UNION { VALUES ?g2 { ${GAMES} } ?p wdt:P2416 ?g2 } UNION { ?p wdt:P8878 [] } ?p wdt:P31 wd:Q5 } }
    BIND(${isCs("?p")} AS ?cs)
    OPTIONAL { ?p wdt:P8878 ?hltv } OPTIONAL { ?p wdt:P742 ?nick } OPTIONAL { ?p wdt:P1559 ?real } OPTIONAL { ?p wdt:P27 ?country } OPTIONAL { ?p wdt:P569 ?birth }
    OPTIONAL { ?p p:P54 ?m. ?m ps:P54 ?team. OPTIONAL { ?m pq:P580 ?start } OPTIONAL { ?m pq:P582 ?end } }
    ${SERVICE} }`);
  const out = new Map<string, WdPlayer>();
  for (const r of rows) {
    const id = qid(r, "p");
    const nick = r.nick?.value ?? label(r.pLabel);
    if (!nick) continue;
    let p = out.get(id);
    if (!p) out.set(id, (p = { id, nick, realName: r.real?.value ?? null, country: label(r.countryLabel), birth: day(r.birth), cs: r.cs?.value === "true", teams: [] }));
    if (/^\d+$/.test(r.hltv?.value ?? "")) p.hltv = r.hltv!.value;
    const name = label(r.teamLabel);
    const start = day(r.start), end = day(r.end);
    if (name && !p.teams.some((t) => t.name === name && t.start === start)) p.teams.push({ name, start, end });
  }
  return [...out.values()];
}

async function link(type: string, ext: string, entity: number, confidence: string) {
  await sql`INSERT INTO external_id (source, entity_type, external_id, entity_id, url, confidence)
    VALUES ('wikidata', ${type}, ${ext}, ${entity}, ${"https://www.wikidata.org/wiki/" + ext}, ${confidence})
    ON CONFLICT (source, entity_type, external_id) DO UPDATE SET entity_id = EXCLUDED.entity_id, confidence = EXCLUDED.confidence, verified_at = now()`;
}

export async function applyPlayers(players: WdPlayer[]): Promise<Stats> {
  const ids = await identityIndex();
  const stats: Stats = { playersFetched: players.length, corroborated: 0, added: 0, unconfirmed: 0 };
  const byNick = Map.groupBy(players, (p) => nickKey(p.nick));
  for (const [key, candidates] of byNick) {
    const local = ids.players.get(key);
    let chosen: { p: WdPlayer; id: number; confidence: string }[] = [];
    if (local === undefined) {
      const cs = candidates.filter((c) => c.cs); // players of other games never enter the database
      if (cs.length === 1) chosen = [{ p: cs[0], id: await ids.player(cs[0].nick, "wikidata"), confidence: "source-record" }];
      stats.added += chosen.length;
    } else {
      const [{ origin }] = await sql`SELECT origin FROM player WHERE id = ${local}`;
      if (origin === "wikidata") {
        const cs = candidates.filter((c) => c.cs);
        if (cs.length === 1) chosen = [{ p: cs[0], id: local, confidence: "source-record" }];
      } else {
        const teams = await sql`SELECT DISTINCT t.name_key FROM match_player mp JOIN team t ON t.id = mp.team_id WHERE mp.player_id = ${local}`;
        const match = corroborate(candidates, new Set(teams.map((t) => t.name_key)));
        if (match) { chosen = [{ p: match, id: local, confidence: "corroborated-by-team" }]; stats.corroborated++; }
        else {
          // keep the candidates as labelled links; no biography is copied from them
          for (const c of candidates.filter((c) => c.cs)) { await link("player", c.id, local, "unconfirmed"); stats.unconfirmed++; }
        }
      }
    }
    for (const { p, id, confidence } of chosen) {
      await sql`UPDATE player SET real_name = ${p.realName}, country = ${p.country}, birth_date = ${p.birth} WHERE id = ${id}`;
      await link("player", p.id, id, confidence);
      if (p.hltv) await sql`INSERT INTO external_id (source, entity_type, external_id, entity_id, confidence) VALUES ('hltv', 'player', ${p.hltv}, ${id}, ${confidence})
        ON CONFLICT (source, entity_type, external_id) DO UPDATE SET entity_id = EXCLUDED.entity_id`;
      await sql.begin(async (tx) => {
        await tx`DELETE FROM declared_membership WHERE player_id = ${id} AND origin = 'wikidata'`;
        for (const t of p.teams)
          await tx`INSERT INTO declared_membership VALUES (${id}, ${t.name}, ${ids.teams.get(teamKey(t.name)) ?? null}, ${t.start}, ${t.end}, 'wikidata')`;
      });
    }
  }
  return stats;
}

async function syncTeams(): Promise<number> {
  const rows = await query(`SELECT ?t ?tLabel ?countryLabel ?founded ?dissolved ?site ?cs WHERE {
    { SELECT DISTINCT ?t WHERE { VALUES ?g { ${GAMES} ${ESPORTS} } ?t wdt:P641|wdt:P2416 ?g. FILTER NOT EXISTS { ?t wdt:P31 wd:Q5 } } }
    BIND(${isCs("?t")} AS ?cs)
    FILTER EXISTS { ?t wdt:P31/wdt:P279* ?c. VALUES ?c { wd:Q61974339 wd:Q4438121 } }
    OPTIONAL { ?t wdt:P17 ?country } OPTIONAL { ?t wdt:P571 ?founded } OPTIONAL { ?t wdt:P576 ?dissolved } OPTIONAL { ?t wdt:P856 ?site }
    ${SERVICE} }`);
  const ids = await identityIndex();
  const seen = new Set<string>();
  for (const r of rows) {
    const ext = qid(r, "t"), name = label(r.tLabel);
    if (!name || seen.has(ext) || (r.cs?.value !== "true" && !ids.teams.has(teamKey(name)))) continue;
    seen.add(ext);
    const existed = ids.teams.has(teamKey(name));
    const id = await ids.team(name, "wikidata");
    await sql`UPDATE team SET country = ${label(r.countryLabel)}, founded = ${day(r.founded)}, dissolved = ${day(r.dissolved)}, website = ${httpsUrl(r.site?.value)} WHERE id = ${id}`;
    await link("team", ext, id, existed ? "name-only" : "source-record");
  }
  return seen.size;
}

/** Wikidata's esports-team items describe the organization; squads are linked to them afterwards. */
async function syncOrganizations(): Promise<number> {
  const rows = await query(`SELECT ?t ?tLabel ?countryLabel ?founded ?dissolved ?site ?cs WHERE {
    VALUES ?g { ${GAMES} ${ESPORTS} } ?t wdt:P641|wdt:P2416 ?g; wdt:P31 ?c. BIND(${isCs("?t")} AS ?cs) VALUES ?c { wd:Q61974339 wd:Q847017 wd:Q989470 }
    OPTIONAL { ?t wdt:P17 ?country } OPTIONAL { ?t wdt:P571 ?founded } OPTIONAL { ?t wdt:P576 ?dissolved } OPTIONAL { ?t wdt:P856 ?site }
    ${SERVICE} }`);
  const slugs = new Set((await sql`SELECT slug FROM organization`).map((r) => r.slug));
  const seen = new Set<string>();
  const played = new Set((await sql`SELECT name_key FROM team`).map((r) => r.name_key));
  for (const r of rows) {
    const ext = qid(r, "t"), name = label(r.tLabel);
    if (!name || seen.has(ext) || (r.cs?.value !== "true" && !played.has(teamKey(name)))) continue;
    seen.add(ext);
    const v = { name, name_key: teamKey(name), country: label(r.countryLabel), founded: day(r.founded), dissolved: day(r.dissolved), website: httpsUrl(r.site?.value) };
    const [known] = await sql`UPDATE organization SET ${sql(v)} WHERE wikidata_id = ${ext} RETURNING id`;
    if (!known) await sql`INSERT INTO organization ${sql({ ...v, wikidata_id: ext, slug: uniqueSlug(name, slugs) })}`;
  }
  return seen.size;
}

async function syncAwards(): Promise<number> {
  const rows = await query(`SELECT ?x ?awardLabel ?when WHERE {
    VALUES ?g { ${GAMES} ${ESPORTS} } ?x wdt:P641|wdt:P2416 ?g; p:P166 ?s. ?s ps:P166 ?award. OPTIONAL { ?s pq:P585 ?when } ${SERVICE} }`);
  const players = new Map((await sql`SELECT external_id, entity_id FROM external_id WHERE source = 'wikidata' AND entity_type = 'player' AND confidence <> 'unconfirmed'`).map((r) => [r.external_id, r.entity_id]));
  const orgs = new Map((await sql`SELECT wikidata_id, id FROM organization`).map((r) => [r.wikidata_id, r.id]));
  const awards = rows.flatMap((r) => {
    const ext = qid(r, "x"), name = label(r.awardLabel);
    const type = players.has(ext) ? "player" : orgs.has(ext) ? "organization" : null;
    if (!name || !type) return [];
    const year = day(r.when);
    return [{ entity_type: type, entity_id: (type === "player" ? players : orgs).get(ext)!, name, year: year ? Number(year.slice(0, 4)) : null, source_url: `https://www.wikidata.org/wiki/${ext}` }];
  });
  await sql.begin(async (tx) => {
    await tx`DELETE FROM award`;
    if (awards.length) await tx`INSERT INTO award ${tx(awards)}`;
  });
  return awards.length;
}

async function syncEvents(): Promise<number> {
  const rows = await query(`SELECT ?e ?eLabel ?start ?end ?time ?placeLabel ?site ?winnerLabel WHERE {
    VALUES ?g { ${GAMES} } ?e wdt:P641|wdt:P2416 ?g.
    FILTER NOT EXISTS { ?e wdt:P31 wd:Q5 }
    OPTIONAL { ?e wdt:P580 ?start } OPTIONAL { ?e wdt:P582 ?end } OPTIONAL { ?e wdt:P585 ?time }
    FILTER(BOUND(?start) || BOUND(?time))
    FILTER NOT EXISTS { ?e wdt:P31/wdt:P279* wd:Q61974339 }
    OPTIONAL { ?e wdt:P276 ?place } OPTIONAL { ?e wdt:P856 ?site } OPTIONAL { ?e wdt:P1346 ?winner }
    ${SERVICE} }`);
  const slugs = new Set((await sql`SELECT slug FROM event`).map((r) => r.slug));
  const seen = new Set<string>();
  for (const r of rows) {
    const ext = qid(r, "e"), name = label(r.eLabel);
    if (!name || seen.has(ext)) continue;
    seen.add(ext);
    const v = { name, starts_on: day(r.start) ?? day(r.time), ends_on: day(r.end), location: label(r.placeLabel), website: httpsUrl(r.site?.value), winner: label(r.winnerLabel) };
    const [known] = await sql`SELECT entity_id FROM external_id WHERE source = 'wikidata' AND entity_type = 'event' AND external_id = ${ext}`;
    let id: number = known?.entity_id;
    if (id) await sql`UPDATE event SET ${sql(v)} WHERE id = ${id}`;
    else [{ id }] = await sql`INSERT INTO event ${sql({ ...v, slug: uniqueSlug(name, slugs), origin: "wikidata" })} RETURNING id`;
    await link("event", ext, id, "source-record");
  }
  return seen.size;
}

export const wikidata: Provider = {
  ...catalog.wikidata,
  async sync() {
    const teams = await syncTeams();
    const players = await applyPlayers(await fetchPlayers());
    const events = await syncEvents();
    const organizations = await syncOrganizations();
    const awards = await syncAwards();
    return { teams, events, organizations, awards, ...players };
  },
};
