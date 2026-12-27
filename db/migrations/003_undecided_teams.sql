-- announced matches may still be waiting for a bracket result
ALTER TABLE match ALTER COLUMN team_a DROP NOT NULL, ALTER COLUMN team_b DROP NOT NULL;
