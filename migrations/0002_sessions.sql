-- Device sessions: a tablet bound to one child, or Pappy's dashboard.
CREATE TABLE IF NOT EXISTS session (
  token       TEXT PRIMARY KEY,           -- random, stored in an HttpOnly cookie
  kind        TEXT NOT NULL,              -- tablet | pappy
  child_id    TEXT REFERENCES child(id),  -- set for tablet sessions
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
