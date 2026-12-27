ALTER TABLE match ADD COLUMN games jsonb;
CREATE TABLE bracket_match (
  stage_id int NOT NULL, ps_id int NOT NULL, label text NOT NULL, starts_at timestamptz, status text, a_name text, b_name text,
  a_score int, b_score int, winner_side text, depth int NOT NULL, PRIMARY KEY (stage_id, ps_id)
);
