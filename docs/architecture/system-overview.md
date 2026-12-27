# System overview

```mermaid
flowchart LR
  VRS[Valve VRS git repo] --> W
  WD[Wikidata] --> W
  ST[Steam News] --> W
  PS[PandaScore - needs token] -.-> W
  W[Sync worker: adapters] --> DB[(PostgreSQL)]
  DB --> N[Next.js server] --> B[Browser]
```

A failing provider is logged in `sync_run` and the rest continue. Existing data stays, with its verification date.
Rate limit per process in `src/proxy.ts`; `/api/health`; `scripts/backup.sh` (manual); CI in `.github/workflows/ci.yml`.
Not in place: scheduled backups, metrics and alerting.
