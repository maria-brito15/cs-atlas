CREATE TABLE feedback (
  id serial PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('suggestion','problem','wrong-data','other')),
  message text NOT NULL, contact text, sent_at timestamptz NOT NULL DEFAULT now()
);
