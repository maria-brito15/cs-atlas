ALTER TABLE team ADD COLUMN logo_url text;
CREATE TABLE profile (
  entity_type text NOT NULL CHECK (entity_type IN ('player','team','organization','event')), entity_id int NOT NULL,
  summary text, summary_url text, lang text, links jsonb NOT NULL DEFAULT '[]', fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, entity_id)
);
