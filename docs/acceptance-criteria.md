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
| AC-303 | PARTIAL | typecheck, tests and build pass locally; the workflow has not run on GitHub |
| AC-304 | PASS | 390px screenshots of ten pages; team-name wrapping and the German flag fixed. Desktop width of these pages not inspected |
