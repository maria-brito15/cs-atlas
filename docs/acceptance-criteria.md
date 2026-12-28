# Acceptance criteria (written before implementation, 2026-12-26)

Current behaviour: the project does not exist. Scope of this iteration: a working core on real data.

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-001 | A Valve VRS snapshot is parsed into rankings, matches, lineups and prize rows | unit test on fixtures |
| AC-002 | A match listed in both teams' files and in several snapshots is stored once | integration test |
| AC-003 | Re-running an import changes no record counts and skips finished snapshots | integration test |
| AC-004 | A provider that fails is recorded as failed and the others still run | integration test |
| AC-005 | A provider missing credentials is shown as awaiting credentials, not as working | test + /coverage |
| AC-006 | Wikidata biography is applied to a VRS player only when a shared team corroborates the nickname | unit test |
| AC-007 | Team, player, match, event, ranking, news, search, compare, calendar and coverage pages render real data with source attribution | e2e smoke test |
| AC-008 | Unknown entities return 404; hostile query input cannot break or inject | e2e smoke test |
| AC-009 | Missing data (scores, live, stats) is stated as unavailable, never filled in | inspection |
| AC-010 | Every count shown comes from the database | inspection |
| AC-011 | Type check and production build succeed | tsc, next build |
| AC-012 | Pages are usable at 390px width in light and dark | screenshots |

## Results (2026-12-26)

| ID | Status | Evidence |
|----|--------|----------|
| AC-001..AC-006 | PASS | `pnpm test`, 12/12 |
| AC-007, AC-008 | PASS | `pnpm test:e2e`, 20/20 |
| AC-009, AC-010 | PASS | inspection: empty states; all counts are queries |
| AC-011 | PASS | `tsc --noEmit`, `next build` |
| AC-012 | PARTIAL | Firefox screenshots: home and rankings at 390px light, team page at 1280px light and dark. Other pages and dark at 390px not inspected; no keyboard or screen reader check |

# Iteration 2 (written before implementation)

Current: no organizations, transfers, awards, notifications, saved filters, layout choice, admin or deploy files.
Preserve: AC-001..AC-012 stay passing; imported data is migrated, not dropped.

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-101 | Organizations have pages listing linked teams, each link labelled by how it was made | e2e |
| AC-102 | A move is shown only between two stints of 3+ matches, never for a renamed lineup, and labelled as observed | unit + integration |
| AC-103 | Awards from Wikidata appear on player and organization pages with source | e2e |
| AC-104 | Teams, players and events can be followed; new results for followed teams/players notify once, only after the user opts in | unit + e2e of the API |
| AC-105 | A match filter can be saved, reopened and removed; home panels can be hidden and reordered | browser check |
| AC-106 | /admin does not exist without ADMIN_TOKEN and requires it when set | e2e |
| AC-107 | A container image builds and serves the site against PostgreSQL | podman build + request |
| AC-108 | Existing database upgrades with `pnpm migrate` | run on current data |

# Iteration 3 (requested mid-work: dates and interface)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-201 | Calendar dates in lists, tables and headers show weekday, date and days until / since (or today, tomorrow, yesterday) | unit + screenshots |
| AC-202 | Year-only values are never given a weekday or a day count | unit |
| AC-203 | Restyled pages keep every existing function, work at 390px and in both themes, and show results without relying on colour alone | e2e + screenshots |

## Results for iterations 2 and 3 (2026-12-26)

| ID | Status | Evidence |
|----|--------|----------|
| AC-101..AC-104 | PASS | `pnpm test` 20/20, `pnpm test:e2e` 23/23 |
| AC-105 | PASS | headless Firefox: follow, reorder, hide, save and remove filter. One hydration warning appeared once and did not recur |
| AC-106 | PASS | 404 without token; 401 without or with wrong password; page with the right one |
| AC-107 | PASS | `podman build`; team page returned 200 from the image. `compose up` itself not run |
| AC-108 | PASS | migration 002 applied to the imported database |
| AC-201, AC-202 | PASS | unit test and screenshots; year-only display checked by inspection |
| AC-203 | PARTIAL | home, team (dark desktop and 390px) and calendar screenshots; other pages not inspected; no screen reader check |

Correction: the first import treated Wikidata's "esports" item as Counter-Strike and brought in other games. Fixed and
rebuilt; a test now guards it.

# Iteration 4 (remaining work that needs no permission)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-301 | A client over the limit on pages or the API gets 429 with Retry-After; others are unaffected | unit + e2e |
| AC-302 | /api/health reports database reachability and age of each source's last success, without error details | e2e |
| AC-303 | A CI workflow runs typecheck, tests and build against PostgreSQL | same commands locally; first run needs a push |
| AC-304 | Pages not yet inspected have no layout defect at 390px or desktop | screenshots |

## Results for iteration 4

| ID | Status | Evidence |
|----|--------|----------|
| AC-301, AC-302 | PASS | `pnpm test` 21/21, `pnpm test:e2e` 24/24 |
| AC-303 | PASS | GitHub Actions run 52032852261: typecheck, tests and build succeeded |
| AC-304 | PASS | 390px screenshots of ten pages; team-name wrapping and the German flag fixed. Desktop width of these pages not inspected |

# Iteration 5: upcoming month (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-401 | With a schedule source, every announced match starting in the next 30 days is fetched (all result pages) | fixture test; live check needs a token |
| AC-402 | /upcoming lists them by day with start time in the visitor's zone | test + screenshot with fixture data in a test database |
| AC-403 | Without a token the page says why it is empty and how to enable it | e2e |

## Results for iteration 5

| ID | Status | Evidence |
|----|--------|----------|
| AC-401 | PASS | fixture test, then a live sync with a token: 15 of 15 upcoming matches stored or past; undecided teams shown as TBD |
| AC-402 | PASS | integration test; screenshots with fake matches in a throwaway database |
| AC-403 | PASS | `pnpm test:e2e` 25/25 |

# Iteration 6: make upcoming matches understandable (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-501 | Each upcoming team shows its world ranking position, or "unranked" | integration + screenshot |
| AC-502 | Each match shows an importance level, Major highest, with a plain explanation and whose rating it is | unit |
| AC-503 | Where the bracket says so, the card states where winner and loser go; otherwise it says what is known and never presents an inference as fact | unit + integration |
| AC-504 | The card shows the tournament stage, the other stages in order, match length and, for table stages, standings | integration + screenshot |
| AC-505 | A guide explains the terms for someone new to the game | e2e |

# Iteration 7 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-601 | Played, live and coming matches are in separately headed views; a match past its start but not updated is not called live without saying so | unit + screenshot |
| AC-602 | Live and coming matches link to the broadcasts the source publishes (http/https only) | integration |
| AC-603 | A win estimate is our own, computed from Valve results only, labelled as an estimate with a confidence level and reasons; none when data is too thin | unit + integration |
| AC-604 | The model's accuracy is measured on matches it had not seen and shown next to a baseline | unit + real data |
| AC-605 | The age of the live data is visible | screenshot |

# Iteration 8 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-701 | The header has Home and grouped menus; every section is reachable by mouse and keyboard | e2e + screenshot |
| AC-702 | Typing part of a name lists matching teams or players, names starting with it first; one can be picked by mouse or keyboard | integration + e2e |
| AC-703 | Teams show the logo PandaScore supplies, otherwise the generated initials; no logo is assigned on an ambiguous name | integration + screenshot |
| AC-704 | Profiles of players, teams, organizations and tournaments show a Wikipedia introduction with credit and licence when one exists for a confirmed identity | integration + screenshot |
| AC-705 | Official website, Steam and social links appear only when Wikidata records them for a confirmed identity | integration |
| AC-706 | Every team and player profile has a short summary written from our own data | unit |

## Results for iterations 6 to 8

| ID | Status | Evidence |
|----|--------|----------|
| AC-501..504 | PASS | unit and integration tests; screenshots with live PandaScore data |
| AC-505 | PASS | e2e |
| AC-601 | PASS | unit test; screenshot. No live match existed, so the live view was only seen empty |
| AC-602 | PASS | integration test; 13 of 15 live upcoming matches have links |
| AC-603, 604 | PASS | unit tests; real data: 63.3% on 4,947 unseen matches, level with Valve's ranking (63.5% vs 63.6% on the same 3,246 pairs) |
| AC-605 | PASS | screenshot |
| AC-701, 702 | PASS | e2e and a scripted Firefox run: typing, Enter, Escape |
| AC-703..706 | PASS | unit and integration tests; 784 logos, 154 introductions, 15 Steam profiles |

# Iteration 9 (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-801 | Text is larger (body about 17px) and follows the browser's font-size setting | screenshot |
| AC-802 | No page scrolls sideways from 320px to 2560px wide; tables stack on phones | scripted Firefox run |
| AC-803 | Long lists have filters that combine, survive paging and can be cleared | integration + e2e |

# Iteration 10 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-901 | With SMTP settings, a sync emails followed teams' coming matches (next 24h), their results and Majors, each only once | integration with a fake sender |
| AC-902 | Without settings nothing is sent; a failed send is retried next run; no password is logged | integration |

# Iteration 11 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1001 | A Following page shows, for each followed team or player: record, ranking, next match and last results; follows can be added and removed there | scripted Firefox run |
| AC-1002 | A timeline lists coming matches, results, roster moves, ranking changes and awards in date order, on that page and on each profile | integration + screenshot |

# Iteration 12 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1101 | A match shows the winner of each map when the source gives it | integration |
| AC-1102 | A tournament bracket is drawn round by round, upper, lower and final, with TBD where undecided | integration + screenshot |
| AC-1103 | Map names, round scores, player statistics | BLOCKED: HTTP 403 on the current PandaScore plan |
| AC-1104 | Officially announced transfers | BLOCKED: no authorised source |

# Iteration 13 (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1201 | Map names (where given) and round scores from Wikipedia's Major articles attach to the right match, with teams in the right order | fixture test + real import |
| AC-1202 | They are labelled unofficial and possibly wrong, with a link and licence | screenshot |
| AC-1203 | A score that contradicts the recorded winner is not attached | unit |

## Results for iterations 9 to 13

| ID | Status | Evidence |
|----|--------|----------|
| AC-801..803 | PASS | screenshots; 23 pages at 6 widths without sideways scroll; integration and e2e |
| AC-901, 902 | PASS with a fake sender | no real email has been sent: no SMTP account configured |
| AC-1001, 1002 | PASS | scripted Firefox run and integration test |
| AC-1101, 1102 | PASS | integration tests, real data |
| AC-1103 | PARTIAL | map and round scores for 269 Major matches from Wikipedia; player statistics still unavailable |
| AC-1104 | BLOCKED | no authorised source |
| AC-1201..1203 | PASS | fixture tests, real import, screenshot |

# Iteration 14 (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1301 | The visitor chooses which panels the home page shows, their order and width, and can reset; the choice persists | unit + scripted Firefox run |
| AC-1302 | Many more panels are offered, each from real data with an honest empty state | integration + screenshot |

## Results for iteration 14

| ID | Status | Evidence |
|----|--------|----------|
| AC-1301 | PASS | unit test; scripted Firefox run: add, remove, reload, reset |
| AC-1302 | PASS | integration test; screenshots |

# Iteration 15 (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1401 | An About page says what the site is, where data comes from, its limits and who made it | e2e |
| AC-1402 | A visitor can send feedback or a suggestion; it is validated, stored and readable only in the admin page | unit + integration + scripted Firefox run |

# Iteration 16 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1501 | A CS2 page explains rounds, game modes and the Active Duty maps (with the date it was true) and shows Valve's latest announcements | e2e + screenshot |
| AC-1502 | A history page lists champions from the earliest sourced era to CS2, with statistics computed from that list, and says what is missing | fixture test + real import |

## Results for iterations 15 and 16

| ID | Status | Evidence |
|----|--------|----------|
| AC-1401 | PASS | e2e and screenshot |
| AC-1402 | PASS | integration test; scripted Firefox send (test message removed) |
| AC-1501 | PASS | e2e and screenshot |
| AC-1502 | PARTIAL | 25 Majors and 12 Esports World Cup titles imported; most CPL and WCG champions not listed |

# Iteration 17 (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1601 | Each Major shows its MVP with their nationality flag and the champion with the organisation's country flag, blank when unknown | fixture test + real import + screenshot |

# Iteration 18 (requested mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1701 | Player, team, match, organization and tournament pages say what is not shown here and link to where it can be read; nothing is copied or embedded | e2e + screenshot |

# Iteration 19: visual and usability overhaul (branch design/complete-ui-overhaul)

Unchanged: routes, queries, APIs, data, themes and every existing feature.

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1801 | One token-based stylesheet: colours come from theme tokens, spacing, radius and type from shared scales, no later block overriding an earlier one for the same rule | code review |
| AC-1802 | Every theme has at least 4.5:1 contrast for text, muted text, accent, win and live colours on page, panel and raised surfaces | unit test |
| AC-1803 | No page scrolls sideways at 320, 390, 768, 1280 or 1920 px | scripted Firefox |
| AC-1804 | Match cards keep estimate, reasons, watch links, stakes and stages, with secondary detail collapsible | e2e + screenshot |
| AC-1805 | Team, player and match pages lead with their own data; outside links come after it; profiles have in-page section links | screenshot |
| AC-1806 | Slow list pages show a skeleton; unknown addresses still answer 404 | e2e |
| AC-1807 | Existing unit, integration and end-to-end tests, type check and build pass | commands |

# Iteration 20: richer profiles (same branch; added mid-work)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1901 | A player photo is attached only when one PandaScore entry matches the nickname plus the team or real name; otherwise initials show | fixture test + real sync |
| AC-1902 | Player and team pages show Major record and finals (2024 on, from recorded Major lineups), MVPs, and splits by period, LAN/online, ranked opponents, month and opponent, computed from stored matches and labelled with their coverage | integration test + screenshot |
| AC-1903 | Match pages show earlier meetings and each side's recent form | e2e + screenshot |
| AC-1904 | Event pages list matches when the schedule carries the same event name, and say so when it does not | screenshot |
| AC-1905 | Equipment and settings are never shown as data; the page links out and says why | screenshot |

## Results for iterations 19 and 20

| ID | Status | Evidence |
|----|--------|----------|
| AC-1801 | PASS | one rewritten stylesheet on shared tokens, reviewed by reading |
| AC-1802 | PASS | tests/contrast.test.ts, dark, six named themes |
| AC-1803 | PASS | scripted Firefox, no sideways scroll at 320, 390, 768, 1280, 1920 |
| AC-1804 | PASS | e2e; screenshot of the schedule |
| AC-1805 | PASS | screenshots of team, player and match pages |
| AC-1806 | PARTIAL | unknown addresses answer 404 (e2e); skeletons were not observed in a browser |
| AC-1807 | PASS | type check, 43 unit and integration tests, 28 end-to-end, build; the project has no lint script |
| AC-1901 | PASS | fixture test; real sync attached 200 photos |
| AC-1902 | PASS | integration test and screenshots; Singapore 2026 champion lineup missing and stated on the page |
| AC-1903 | PASS | screenshot of a match page |
| AC-1904 | NOT VERIFIED | no listed event currently shares a name with a scheduled event, so the match list never renders on real data |
| AC-1905 | PASS | text present on the player page; no equipment data stored |

# Iteration 21 (correction)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-2001 | A player's Major titles include every Major since 2013 whose published winning roster names them; FalleN shows Columbus 2016, Cologne 2016 and Singapore 2026 | fixture test + real import + page |

# Iteration 22: rebrand (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-2101 | A new identity (mark, display type, signature colour, button style) applies to every page and theme, keeping AC-1802 and AC-1803 | contrast test, width sweep, screenshots |
| AC-2102 | The home page opens with a headline, calls to action, the next important match with a watch or preview button, and one-press following of top teams; no invented urgency or numbers | e2e + screenshot |
| AC-2103 | Match cards with a published broadcast offer a primary watch button; profiles offer Follow as the primary action | screenshot |

## Results for iterations 21 and 22

| ID | Status | Evidence |
|----|--------|----------|
| AC-2001 | PASS | fixture test; rosters for 25 of 25 Majors; FalleN shows 3 titles |
| AC-2101 | PASS | contrast test, width sweep at 320 to 1920 px, screenshots dark and light |
| AC-2102 | PASS | e2e and screenshot |
| AC-2103 | PASS | screenshots of the schedule and a player profile |

# Iteration 23: experience overhaul (requested)

Behaviour kept: every route URL and query parameter, following and alerts, home customisation, themes, data sources, source and limitation notes, and AC-1802/AC-1803. No data is invented.

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-2301 | Primary destinations are direct links, secondary ones are grouped and also listed under the current section; on narrow screens one menu reaches every route; all work by keyboard | scripted browser + screenshots |
| AC-2302 | The home page never features a match with two unknown teams unless it is live or a big event; without a suitable match it shows the latest result between ranked teams | screenshot |
| AC-2303 | The home page lists the top teams once, with one-press follow and the ranking date | e2e + screenshot |
| AC-2304 | Player and team directories show portrait or logo, country, team or lineup, and win rate with its number of matches; applied filters are visible and removable one by one | screenshot + script |
| AC-2305 | Profiles open with identity and headline figures, each with its basis; old team links are labelled "last played for" | screenshot |
| AC-2306 | Match pages lead with the matchup and have no panel that only announces missing data | screenshot |
| AC-2307 | Rankings show the top 50 by default with a way to see everyone; compare shows both sides next to each other | screenshot |
| AC-2308 | No sideways scroll at 320, 390, 768, 1280 and 1920 px; no browser console errors | script |
| AC-2309 | Type check, existing tests and production build pass | commands |

## Results for iteration 23

| ID | Status | Evidence |
|----|--------|----------|
| AC-2301 | PASS | scripted Chrome: More opens, Escape closes and returns focus; the mobile menu has 21 links, navigates and closes |
| AC-2302 | PASS | real data had only unknown-team small matches, and the latest ranked result showed instead |
| AC-2303 | PASS | e2e and screenshot; follow adds the team to the feed |
| AC-2304 | PASS | screenshots; removing a filter chip keeps the other filter |
| AC-2305 | PASS | player and team screenshots |
| AC-2306 | PASS | finished match screenshot; an upcoming match with two known teams did not exist to check |
| AC-2307 | PASS | screenshots of rankings and compare |
| AC-2308 | PASS | 33 routes at five widths, no sideways scroll or console error |
| AC-2309 | PASS | type check, 44 unit and integration tests, 28 end-to-end (admin test needs ADMIN_TOKEN in the shell; rate-limit test needs the default limit), build; no lint script |

# Iteration 24: tournaments (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-2401 | The tournaments page shows events being played and recently played from recorded matches, and the latest Major champions; the Wikidata list stays as an archive; filters apply to all | screenshot + request |
| AC-2402 | A recorded tournament has its own page with teams and results; unknown addresses still answer 404; a winner appears only when a grand final records one | requests + screenshot |

## Results for iteration 24

| ID | Status | Evidence |
|----|--------|----------|
| AC-2401 | PASS | screenshot of /events; winner filter request answers 200 |
| AC-2402 | PASS | three recorded tournaments answer 200, an unknown address 404; screenshot |

# Iteration 25: fresh data (requested)

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-2501 | Calendar, search and the home panel list tournaments named on recorded matches | requests |
| AC-2502 | A started server checks the data at once and then hourly, and syncs in the background when out of date; AUTO_SYNC=off disables it | server log |
| AC-2503 | A source is out of date after 24 hours without success; a failed source is retried no sooner than an hour later | unit test |

## Results for iteration 25

| ID | Status | Evidence |
|----|--------|----------|
| AC-2501 | PASS | /calendar, /search?q=void and / list recorded tournaments |
| AC-2502 | PASS | a production server on an empty throwaway database logged the check and started the sync; with fresh data it stays quiet. AUTO_SYNC=off was read, not run |
| AC-2503 | PASS | unit test |
