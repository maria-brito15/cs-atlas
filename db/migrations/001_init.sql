CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE team (
  id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, name_key text NOT NULL,
  country text, founded date, dissolved date, website text, origin text NOT NULL
);
CREATE INDEX team_key ON team (name_key);
CREATE INDEX team_trgm ON team USING gin (name gin_trgm_ops);

CREATE TABLE player (
  id serial PRIMARY KEY, slug text NOT NULL UNIQUE, nickname text NOT NULL, nick_key text NOT NULL,
  real_name text, country text, birth_date date, uncertain boolean NOT NULL DEFAULT false, origin text NOT NULL,
  -- precomputed after each import so listings never scan every lineup
  last_team int REFERENCES team, last_seen date
);
CREATE INDEX player_recent ON player (last_seen DESC NULLS LAST, nick_key, id);
CREATE INDEX player_key ON player (nick_key);
CREATE INDEX player_trgm ON player USING gin (nickname gin_trgm_ops);

CREATE TABLE event (
  id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, starts_on date, ends_on date,
  location text, website text, winner text, origin text NOT NULL
);
CREATE INDEX event_dates ON event (starts_on DESC);
CREATE INDEX event_trgm ON event USING gin (name gin_trgm_ops);

CREATE TABLE match (
  id serial PRIMARY KEY, dedup_key text NOT NULL UNIQUE, played_on date NOT NULL, starts_at timestamptz,
  status text NOT NULL CHECK (status IN ('scheduled','running','finished','canceled')),
  team_a int NOT NULL REFERENCES team, team_b int NOT NULL REFERENCES team,
  winner int REFERENCES team, score_a int, score_b int, lan boolean,
  event_name text, stream_url text, origin text NOT NULL, source_url text,
  verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_date ON match (played_on DESC, id DESC);
CREATE INDEX match_a ON match (team_a, played_on DESC);
CREATE INDEX match_b ON match (team_b, played_on DESC);
CREATE INDEX match_status ON match (status, starts_at);

-- (date, lineup, result) lookups; lets later snapshots find a match even under a new team name
CREATE TABLE match_key (key text NOT NULL, match_id int NOT NULL REFERENCES match ON DELETE CASCADE, PRIMARY KEY (key, match_id));
-- a lineup's earlier listed names, learned when a later snapshot relabels its matches
CREATE TABLE team_former (
  team_id int NOT NULL REFERENCES team, former_id int NOT NULL REFERENCES team, seen_on date NOT NULL,
  PRIMARY KEY (team_id, former_id)
);

CREATE TABLE match_player (
  match_id int NOT NULL REFERENCES match ON DELETE CASCADE, player_id int NOT NULL REFERENCES player,
  team_id int NOT NULL REFERENCES team, PRIMARY KEY (match_id, player_id)
);
CREATE INDEX match_player_p ON match_player (player_id, team_id);
CREATE INDEX match_player_t ON match_player (team_id, player_id);

CREATE TABLE ranking_entry (
  source text NOT NULL, region text NOT NULL, as_of date NOT NULL, position int NOT NULL,
  team_id int NOT NULL REFERENCES team, points int NOT NULL, roster text[] NOT NULL, source_url text NOT NULL,
  PRIMARY KEY (source, region, as_of, position)
);
CREATE INDEX ranking_team ON ranking_entry (team_id, region, as_of);

CREATE TABLE team_prize (
  team_id int NOT NULL REFERENCES team, won_on date NOT NULL, usd numeric(12,2) NOT NULL,
  PRIMARY KEY (team_id, won_on, usd)
);

CREATE TABLE declared_membership (
  player_id int NOT NULL REFERENCES player ON DELETE CASCADE, team_name text NOT NULL,
  team_id int REFERENCES team, started date, ended date, origin text NOT NULL
);
CREATE INDEX declared_p ON declared_membership (player_id);

CREATE TABLE external_id (
  source text NOT NULL, entity_type text NOT NULL, external_id text NOT NULL, entity_id int NOT NULL,
  url text, confidence text NOT NULL, collected_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source, entity_type, external_id)
);
CREATE INDEX external_entity ON external_id (entity_type, entity_id);

CREATE TABLE news (
  source text NOT NULL, external_id text NOT NULL, title text NOT NULL, url text NOT NULL,
  published_at timestamptz NOT NULL, PRIMARY KEY (source, external_id)
);

CREATE TABLE sync_run (
  id serial PRIMARY KEY, source text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz, status text NOT NULL DEFAULT 'running', stats jsonb, error text
);
CREATE TABLE import_checkpoint (
  source text NOT NULL, unit text NOT NULL, done_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (source, unit)
);
