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
Not in place: rate limiting on the web app, backups, metrics/alerting (only `sync_run` history), CI.
