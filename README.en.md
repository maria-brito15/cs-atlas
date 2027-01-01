# CS Atlas

[Português](README.md) · **English**

**All of competitive Counter-Strike, connected.** Matches, teams, players, organizations, rankings, tournaments and comparisons in one website, built only from sources that allow the use. The interface is in English.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![Podman](https://img.shields.io/badge/Podman-892CA0?logo=podman&logoColor=white)

> **Status:** first version, for local use. Valve's ranking repository has no licence file, so the site should not be published before that is answered.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [Implementation decisions](#implementation-decisions)
- [Security](#security)
- [Tests](#tests)
- [Future improvements](#future-improvements)

## Features

- Match history with filters, grouped by day, with the weekday and how long ago it was
- Team, player and organization profiles, with observed rosters and recent form
- Valve ranking (global and regional), with history and a trend chart
- Roster moves inferred from lineups
- Head-to-head between teams or players
- Tournaments, awards, official news, global search and a calendar with `.ics` export
- Follow teams, players and tournaments, alerts while the page is open, saved filters and a custom layout
- Data coverage page and a read-only admin page
- Light and dark themes
- Profiles with photos (when identity checks out), Major record, MVPs, and performance by period, LAN or online, opponent and month
- Match pages with earlier meetings and recent form; a player leaderboard
- One design system, seven themes with tested contrast, responsive layout

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) and React 19 |
| Language | TypeScript |
| Styles | Plain CSS |
| Database | PostgreSQL 17, plain SQL and `pg_trgm` search |
| Sync | Node worker, with resume checkpoints in the database |
| Tests | `node:test` |
| Container | Podman or Docker |

## How it works

1. The worker clones Valve's ranking repository and imports one snapshot at a time.
2. A match listed by both teams and in several snapshots is stored once.
3. Wikidata adds biographies when a shared team confirms the identity.
4. Roster moves and organization links are recalculated.
5. The website reads only the database.

| Source | What it provides |
|---|---|
| [Valve Regional Standings](https://github.com/ValveSoftware/counter-strike_regional_standings) | Matches, lineups, rankings and prizes since 2024 (event data provided by HLTV.org) |
| [Wikidata](https://www.wikidata.org/) (CC0) | Biographies, organizations, awards and some tournaments |
| Steam Web API | Official news |
| PandaScore | Schedule and results, optional, needs a token |

Details in [licensing](docs/research/licensing.md) and the [permission requests](docs/permissions/README.md).

## Getting started

```bash
git clone https://github.com/maria-brito15/cs-atlas.git
cd cs-atlas
```

You need Node.js 24, pnpm, Podman and git.

```bash
pnpm install
pnpm db:up          # PostgreSQL on 127.0.0.1:5433
pnpm sync           # the first run takes a few minutes
pnpm dev            # http://localhost:3000
```

With Docker or Podman Compose:

```bash
POSTGRES_PASSWORD=change-me ADMIN_TOKEN=change-me-12-chars podman compose up --build
```

### Environment variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `ADMIN_TOKEN` | Enables `/admin` (12+ characters, used as the password), optional |
| `PANDASCORE_TOKEN` | Schedule and results, optional |
| `AUTO_SYNC` | The site refreshes data at start and when over 24 h old; `off` disables it |
| `POSTGRES_PASSWORD` | Database password for Compose |

### Scripts

| Command | What it does |
|---|---|
| `pnpm sync` | Imports and updates the data |
| `pnpm sync pandascore` | Refreshes only the schedule (token in `.env`) |
| `pnpm live` | Refreshes the schedule every 5 minutes (for live matches) |
| `pnpm worker` | Syncs every 6 hours |
| `pnpm migrate` | Updates the database schema |
| `pnpm build` and `pnpm start` | Production build |
| `scripts/backup.sh` | Database backup |

## Project structure

```
src/
├── app/            # pages, components and routes
├── lib/            # queries, dates, validation and visual identity
└── ingest/         # one adapter per source, sync and derived data
db/migrations/      # database schema
tests/              # unit, integration and end to end
docs/               # research, architecture, criteria and permission requests
```

## Data model

| Entity | Role |
|---|---|
| `team`, `player`, `event`, `organization` | Main records |
| `match`, `match_player` | Result and who played for whom on each date |
| `ranking_entry`, `team_prize` | Ranking and prize history |
| `roster_move`, `award` | Derived moves and awards |
| `external_id` | Origin, URL and confidence of each link |
| `sync_run`, `import_checkpoint` | Import tracking |

## Implementation decisions

- **A name is not an identity.** A match is recognised by date, lineup and result, because Valve renames rosters.
- **No invented data.** Scores, statistics or live data that no source provides are shown as unavailable.
- **Isolated sources.** One failing does not stop the others.
- **Honest precision.** Dates known only by year show only the year.

## Security

- Parameterized queries and input validation
- Security headers and a content security policy
- `/admin` does not exist without a token; constant-time comparison
- No user accounts: favourites stay in the browser
- Per-client rate limit (`RATE_LIMIT`, 600 a minute). The address comes from `X-Forwarded-For`, so it only truly protects behind a reverse proxy
- `/api/health` for monitoring, without error details

## Tests

```bash
pnpm typecheck && pnpm test                          # needs the database running
pnpm build && pnpm exec next start -p 3100 &         # then:
pnpm test:e2e                                        # needs imported data
```

## Future improvements

Tournament brackets, map scores, player statistics, live data, history before 2024, e-mail or push notifications and monitoring alerts. Some of this depends on access to new sources.

## Our own analysis

`/analysis` shows a favourite estimate and a ranking computed by this project (player Elo, Valve results only), with accuracy measured on matches the model had not seen. Not for betting.

Logos come from PandaScore; profile text from Wikipedia (CC BY-SA 4.0).

## Email alerts

Set `SMTP_*`, `ALERT_EMAIL_TO` and `ALERT_TEAMS` in `.env` (see `.env.example`). Each sync emails the chosen teams' matches in the next 24 hours, their results, and Major matches.

---

Developed by [Duda P. Brito](https://dudabrito.netlify.app/)

If this project helped you, [buy me a coffee on Ko-fi](https://ko-fi.com/dudapbrt) ☕
