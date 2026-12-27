-- tournament stages, bracket paths and tables, as PandaScore publishes them
CREATE TABLE stage (
  ps_id int PRIMARY KEY, serie_id int NOT NULL, league text NOT NULL, serie text, name text NOT NULL,
  tier text, prizepool text, mode text, has_bracket boolean, starts_at timestamptz, ends_at timestamptz
);
CREATE INDEX stage_serie ON stage (serie_id, starts_at);
ALTER TABLE match ADD COLUMN stage_id int, ADD COLUMN label text, ADD COLUMN best_of int;
CREATE TABLE bracket_link (
  stage_id int NOT NULL, from_ps int NOT NULL, to_ps int NOT NULL, kind text NOT NULL CHECK (kind IN ('winner','loser')),
  to_label text NOT NULL, to_at timestamptz, PRIMARY KEY (from_ps, kind, to_ps)
);
CREATE TABLE standing (
  stage_id int NOT NULL, team_id int NOT NULL REFERENCES team, rank int NOT NULL, wins int, losses int,
  PRIMARY KEY (stage_id, team_id)
);
