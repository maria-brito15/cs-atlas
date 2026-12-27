# Stack evaluation

Measured size: about 29k matches, 277k lineup rows, 26k ranking rows. Reads dominate; writes are periodic batches.
The comparison is from engineering judgement, not benchmarks.

| Area | Chosen | Rejected, and why |
|---|---|---|
| Web | Next.js 16 (server rendering) | SvelteKit, Nuxt, React Router: all capable; Next has the larger ecosystem and needs no separate API for server-rendered pages |
| Backend | TypeScript in the Next app + a Node worker | NestJS/Fastify/Hono/Go service: a second deployable with no consumer yet |
| Database | PostgreSQL 17 | ClickHouse, TimescaleDB, warehouse: volume is far below what justifies them |
| Query layer | `postgres` driver with plain SQL | ORM: the hard queries are SQL anyway |
| Jobs | worker loop + checkpoints table | Redis/Valkey/BullMQ/Kafka: a few sources on a timer need no queue |
| Search | PostgreSQL trigram (`pg_trgm`) | Meilisearch/Typesense/OpenSearch: revisit if typo tolerance or ranking falls short |
| Tests | `node:test` | Vitest/Jest: not needed |

Hosting (not deployed): any host for a Node server plus managed PostgreSQL, and a scheduled job for `pnpm sync`.
The sync needs git and persistent or disposable disk for the VRS checkout (about 300 MB).
