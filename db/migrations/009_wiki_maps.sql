-- map and round scores from Wikipedia; unofficial, shown as such
ALTER TABLE match ADD COLUMN map_scores jsonb, ADD COLUMN map_source text;
