ALTER TABLE match ADD COLUMN streams jsonb;
-- our own calculations, rebuilt after each sync from Valve results
CREATE TABLE team_rating (
  team_id int PRIMARY KEY REFERENCES team, rating real NOT NULL, games int NOT NULL, last_played date NOT NULL
);
CREATE TABLE model_report (built_at timestamptz NOT NULL DEFAULT now(), report jsonb NOT NULL);
