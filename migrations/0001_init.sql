-- Professor Pappy — initial schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS family (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  setup_code_hash  TEXT,            -- one-time tablet setup code (hashed)
  pin_hash         TEXT,            -- Pappy's Dashboard PIN (hashed)
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS child (
  id             TEXT PRIMARY KEY,
  family_id      TEXT NOT NULL REFERENCES family(id),
  name           TEXT NOT NULL,
  birth_date     TEXT NOT NULL,      -- YYYY-MM-DD; band is computed from it
  avatar         TEXT,
  band_override  TEXT,               -- seedling | sprout | explorer | adventurer | scholar
  stretch        INTEGER NOT NULL DEFAULT 0,  -- 1 = mix in next band's content
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity (
  id           TEXT PRIMARY KEY,
  child_id     TEXT NOT NULL REFERENCES child(id),
  module_id    TEXT NOT NULL,        -- file id in library/
  subject      TEXT NOT NULL,
  topic        TEXT NOT NULL,
  format       TEXT NOT NULL,        -- lesson | deck | quiz | test | game
  band         TEXT NOT NULL,
  started_at   TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_child ON activity(child_id, started_at);
CREATE INDEX IF NOT EXISTS idx_activity_module ON activity(child_id, module_id);

CREATE TABLE IF NOT EXISTS result (
  activity_id     TEXT PRIMARY KEY REFERENCES activity(id),
  score           INTEGER NOT NULL,
  max_score       INTEGER NOT NULL,
  seconds_spent   INTEGER,
  missed_concepts TEXT                -- JSON array of concept keys
);

CREATE TABLE IF NOT EXISTS concept_log (
  child_id     TEXT NOT NULL REFERENCES child(id),
  concept_key  TEXT NOT NULL,         -- e.g. science.volcanoes.magma-chamber
  subject      TEXT NOT NULL,
  topic        TEXT NOT NULL,
  summary      TEXT NOT NULL,
  mastery      TEXT NOT NULL DEFAULT 'seen',  -- seen | practiced | mastered
  times_missed INTEGER NOT NULL DEFAULT 0,
  last_seen    TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (child_id, concept_key)
);

CREATE TABLE IF NOT EXISTS request_log (
  id                 TEXT PRIMARY KEY,
  child_id           TEXT NOT NULL REFERENCES child(id),
  request_text       TEXT NOT NULL,
  input_kind         TEXT NOT NULL,   -- typed | spoken | picture
  format             TEXT NOT NULL,
  asked_on           TEXT NOT NULL,   -- local date YYYY-MM-DD (America/Chicago)
  status             TEXT NOT NULL DEFAULT 'waiting',  -- waiting | answered | redirected
  answer_module_id   TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (child_id, asked_on)          -- enforces one request per girl per day
);
