# Data sources

See `licensing.md` for permissions. Status reflects 2026-12-26.

| Source | Coverage | Auth | History | Live | Update | Limits / price | Status |
|---|---|---|---|---|---|---|---|
| Valve VRS repo | rankings (global + 3 regions), rosters, per-roster match log (date, opponent, W/L, LAN win), prize amounts | none (git) | snapshots from 2024-08, matches from 2024-02 | no | monthly (weekly early on) | free | working |
| Wikidata | Counter-Strike players, teams, organizations, awards, some tournaments and dated team history (filtered to CS items; `Q300920` is esports in general and is not CS evidence) | none | patchy, all eras | no | community | free; throttled | working |
| Steam News | official CS2 announcements | none | recent 200 | no | as published | 100k/day | working |
| PandaScore | schedule, series results, streams (free tier: fixtures) | token | plan dependent | paid plans | frequent | 1,000 req/h on the fixture tier per its terms | awaiting token; **never run against the live API** |
| LiquipediaDB | broad history | approval + key | deep | partial | frequent | plan limits | not requested |
| GRID Open Access | official match data | application | unclear | delayed | - | eligibility conditions; reports conflict on availability | not evaluated in depth |
| FACEIT Data API | FACEIT-platform matches | key | - | - | - | storage/display terms not read | not integrated |
| Organizers (ESL, BLAST, PGL, StarLadder, Perfect World, CCT) | own events | - | - | - | - | no public API identified in this pass | not researched in depth |
| Journalism RSS | news | none | recent | no | - | per-publisher terms | not evaluated |
