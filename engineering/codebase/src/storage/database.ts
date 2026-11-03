import { DatabaseSync } from "node:sqlite";

// One SQLite file on the PM's machine, shared by the web app's API and the
// MCP server (decided 2026-10-29). Tests pass ":memory:" for a throwaway
// database that lives only while the test runs.
//
// Rules the schema follows:
// - Money and rates are TEXT ("1234.56"), never REAL, which is a float
//   (core principle 5).
// - Assumption revisions, evidence and actuals are only ever INSERTed, never
//   UPDATEd or DELETEd: the newest row wins, and older rows are the history
//   (core principle 2).
const SCHEMA: string = `
  CREATE TABLE IF NOT EXISTS initiatives (
    id                   TEXT PRIMARY KEY,
    name                 TEXT NOT NULL,
    question             TEXT NOT NULL,
    template             TEXT NOT NULL,
    horizon_months       INTEGER NOT NULL,
    launch_month         INTEGER NOT NULL,
    target_payback_month INTEGER NOT NULL,
    created_on           TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assumption_revisions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    key           TEXT NOT NULL,
    customer      TEXT NOT NULL,
    need          TEXT NOT NULL,
    pessimistic   TEXT NOT NULL,
    base          TEXT NOT NULL,
    optimistic    TEXT NOT NULL,
    confidence    TEXT NOT NULL,
    source        TEXT NOT NULL,
    owner         TEXT NOT NULL,
    changed_on    TEXT NOT NULL,
    changed_by    TEXT NOT NULL,
    reason        TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS evidence (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    key           TEXT NOT NULL,
    type          TEXT NOT NULL,
    description   TEXT NOT NULL,
    reference     TEXT NOT NULL,
    added_on      TEXT NOT NULL,
    added_by      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS suggestions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    payload       TEXT NOT NULL,
    proposed_by   TEXT NOT NULL,
    created_on    TEXT NOT NULL,
    status        TEXT NOT NULL,
    decided_by    TEXT,
    decided_on    TEXT
  );

  CREATE TABLE IF NOT EXISTS insights (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    category      TEXT NOT NULL,
    title         TEXT NOT NULL,
    detail        TEXT NOT NULL,
    sources       TEXT NOT NULL,
    owner         TEXT NOT NULL,
    accepted_on   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS frozen_versions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    label         TEXT NOT NULL,
    frozen_on     TEXT NOT NULL,
    scenario      TEXT NOT NULL,
    inputs        TEXT NOT NULL,
    rows          TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS actuals (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    initiative_id TEXT NOT NULL REFERENCES initiatives(id),
    month         INTEGER NOT NULL,
    line          TEXT NOT NULL,
    value         TEXT NOT NULL,
    recorded_on   TEXT NOT NULL,
    recorded_by   TEXT NOT NULL
  );
`;

export function openDatabase(path: string): DatabaseSync {
  const database: DatabaseSync = new DatabaseSync(path);
  // SQLite ignores REFERENCES unless this is switched on for each connection.
  database.exec("PRAGMA foreign_keys = ON;");
  // Lets the API and the MCP server use the same file at the same time.
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec(SCHEMA);
  return database;
}

// Runs several writes as one: either all of them are saved or none is.
// Accepting a suggestion, for example, adds a revision *and* marks the
// suggestion accepted; saving only one of the two would corrupt the ledger.
export function inTransaction<T>(database: DatabaseSync, work: () => T): T {
  database.exec("BEGIN");
  try {
    const result: T = work();
    database.exec("COMMIT");
    return result;
  } catch (error: unknown) {
    database.exec("ROLLBACK");
    throw error;
  }
}
