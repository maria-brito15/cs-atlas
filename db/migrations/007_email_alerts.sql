CREATE TABLE sent_alert (match_id int NOT NULL, kind text NOT NULL, sent_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (match_id, kind));
