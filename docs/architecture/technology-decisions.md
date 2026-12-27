# Decisions

1. **One app, one database, one worker.** Revisit when a second client needs an API.
2. **Providers share a small interface** (`src/ingest/provider.ts`); pages read only the database, never a provider.
3. **Names are not identity.** Matches use lineups; biographies need a corroborating team; ambiguous nicknames are flagged.
4. **Derived listing fields** (player's latest team) are computed at import (`/players` went from 26 s to about 10 ms).
5. **Favourites live in the browser.** No accounts, so no auth surface and no personal data stored.
6. **Year-only dates**: values on 1 January are shown as the year.
