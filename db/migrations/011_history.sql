CREATE TABLE champion (
  series text NOT NULL, game text NOT NULL, year int NOT NULL, event text NOT NULL, winner text NOT NULL,
  runner_up text, result text, source_url text NOT NULL, ord int NOT NULL, PRIMARY KEY (series, ord)
);
CREATE TABLE fact (key text PRIMARY KEY, value text NOT NULL, source_url text NOT NULL, fetched_at timestamptz NOT NULL DEFAULT now());
