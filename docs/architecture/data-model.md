# Data model

Schema: `db/migrations/001_init.sql`.

- `team`, `player`, `event`: canonical entities with slugs.
- `match` + `match_player`: result and who played for whom on that date (the basis of rosters and careers).
- `match_key`: lineup lookups for de-duplication. `team_former`: earlier listed names of a lineup.
- `ranking_entry`: every snapshot, never overwritten. `team_prize`: prize entries by date.
- `declared_membership`: dated team history claimed by Wikidata, kept apart from observed lineups.
- `external_id`: provider id, URL, confidence, collection and verification times.
- `sync_run`, `import_checkpoint`: operations.

- `organization` (Wikidata), `award`, `roster_move` (derived from lineups).

Not modelled yet: ownership history, coaches and staff, event stages and brackets, match maps and statistics, awards, field-level conflicts.
