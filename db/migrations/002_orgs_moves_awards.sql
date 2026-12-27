CREATE TABLE organization (
  id serial PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, name_key text NOT NULL, wikidata_id text NOT NULL UNIQUE,
  country text, founded date, dissolved date, website text
);
ALTER TABLE team ADD COLUMN organization_id int REFERENCES organization, ADD COLUMN org_link text;
CREATE INDEX team_org ON team (organization_id);

CREATE TABLE award (
  entity_type text NOT NULL CHECK (entity_type IN ('player','organization')), entity_id int NOT NULL,
  name text NOT NULL, year int, source_url text NOT NULL
);
CREATE INDEX award_entity ON award (entity_type, entity_id);

-- derived from lineups after each sync; rebuilt, never edited
CREATE TABLE roster_move (
  player_id int NOT NULL REFERENCES player ON DELETE CASCADE, from_team int NOT NULL REFERENCES team, to_team int NOT NULL REFERENCES team,
  last_at_from date NOT NULL, first_at_to date NOT NULL
);
CREATE INDEX move_date ON roster_move (first_at_to DESC);
CREATE INDEX move_player ON roster_move (player_id);
CREATE INDEX move_from ON roster_move (from_team);
CREATE INDEX move_to ON roster_move (to_team);
