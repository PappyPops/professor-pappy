/**
 * Database setup. The Worker creates its own tables (IF NOT EXISTS) on first
 * request, because Cloudflare creates the D1 database during the GitHub build
 * and the build does not run migrations. Keep in step with migrations/.
 */
export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS family (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    setup_code_hash TEXT,
    pin_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS child (
    id TEXT PRIMARY KEY,
    family_id TEXT NOT NULL REFERENCES family(id),
    name TEXT NOT NULL,
    birth_date TEXT NOT NULL,
    avatar TEXT,
    band_override TEXT,
    stretch INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS activity (
    id TEXT PRIMARY KEY,
    child_id TEXT NOT NULL REFERENCES child(id),
    module_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    format TEXT NOT NULL,
    band TEXT NOT NULL,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_child ON activity(child_id, started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_activity_module ON activity(child_id, module_id)`,
  `CREATE TABLE IF NOT EXISTS result (
    activity_id TEXT PRIMARY KEY REFERENCES activity(id),
    score INTEGER NOT NULL,
    max_score INTEGER NOT NULL,
    seconds_spent INTEGER,
    missed_concepts TEXT)`,
  `CREATE TABLE IF NOT EXISTS concept_log (
    child_id TEXT NOT NULL REFERENCES child(id),
    concept_key TEXT NOT NULL,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    summary TEXT NOT NULL,
    mastery TEXT NOT NULL DEFAULT 'seen',
    times_missed INTEGER NOT NULL DEFAULT 0,
    last_seen TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (child_id, concept_key))`,
  `CREATE TABLE IF NOT EXISTS request_log (
    id TEXT PRIMARY KEY,
    child_id TEXT NOT NULL REFERENCES child(id),
    request_text TEXT NOT NULL,
    input_kind TEXT NOT NULL,
    format TEXT NOT NULL,
    asked_on TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    answer_module_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (child_id, asked_on))`,
  `CREATE TABLE IF NOT EXISTS session (
    token TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    child_id TEXT REFERENCES child(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
];

/** First learners. INSERT OR IGNORE keeps this safe to run on every cold start. */
export const SEED: string[] = [
  `INSERT OR IGNORE INTO family (id, name) VALUES ('fam_harmon', 'Harmon Family')`,
  `INSERT OR IGNORE INTO child (id, family_id, name, birth_date, stretch)
     VALUES ('kid_adaya', 'fam_harmon', 'Adaya', '2021-07-29', 1)`,
  `INSERT OR IGNORE INTO child (id, family_id, name, birth_date, stretch)
     VALUES ('kid_selah', 'fam_harmon', 'Selah', '2023-09-20', 0)`,
];

/** Columns added after launch: added once, ignored if already there. */
const NEW_COLUMNS = [`ALTER TABLE child ADD COLUMN read_aloud INTEGER`];

async function addColumns(db: D1Database) {
  for (const sql of NEW_COLUMNS) {
    try {
      await db.prepare(sql).run();
    } catch (e) {
      if (!/duplicate column/i.test(String(e))) throw e;
    }
  }
}

let ready: Promise<void> | null = null;

/** Runs the schema and seed once per Worker instance. */
export function ensureDb(db: D1Database): Promise<void> {
  if (!ready) {
    ready = db
      .batch([...SCHEMA, ...SEED].map((s) => db.prepare(s)))
      .then(() => addColumns(db))
      .catch((err) => {
        ready = null; // try again on the next request
        throw err;
      });
  }
  return ready;
}
