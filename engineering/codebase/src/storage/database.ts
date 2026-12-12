import { DatabaseSync } from "node:sqlite";
import { z } from "zod";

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

  -- The structure of PRD 01: one company, its products, their features, and
  -- the people who use the app. CHECKs refuse empty names, a last line of
  -- defence behind the service's own checks.
  CREATE TABLE IF NOT EXISTS company (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    name          TEXT NOT NULL CHECK (trim(name) <> ''),
    legal_type    TEXT NOT NULL,
    created_on    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL CHECK (trim(name) <> ''),
    description   TEXT NOT NULL,
    kind          TEXT NOT NULL,
    created_on    TEXT NOT NULL,
    created_by    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS features (
    id            TEXT PRIMARY KEY,
    product_id    TEXT NOT NULL REFERENCES products(id),
    -- UNIQUE: a case belongs to at most one feature.
    initiative_id TEXT NOT NULL UNIQUE REFERENCES initiatives(id),
    name          TEXT NOT NULL CHECK (trim(name) <> ''),
    description   TEXT NOT NULL,
    created_on    TEXT NOT NULL,
    created_by    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL CHECK (trim(name) <> ''),
    role          TEXT NOT NULL,
    added_on      TEXT NOT NULL,
    added_by      TEXT NOT NULL,
    removed_on    TEXT,
    removed_by    TEXT
  );

  -- Two people with access can't share a name, or the sign-in list and every
  -- "changed by" would be ambiguous. Only current users count: a removed
  -- user's name can be given to someone new.
  CREATE UNIQUE INDEX IF NOT EXISTS users_current_name
    ON users(name) WHERE removed_on IS NULL;

  CREATE TABLE IF NOT EXISTS product_metric_inputs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id    TEXT NOT NULL REFERENCES products(id),
    month         TEXT NOT NULL,
    key           TEXT NOT NULL,
    value         TEXT NOT NULL,
    source        TEXT NOT NULL,
    entered_on    TEXT NOT NULL,
    entered_by    TEXT NOT NULL
  );

  -- PRD 01, R16: each move of a feature (or, with PRD 08, a hypothetical
  -- product) to a step of its journey. Only ever added.
  CREATE TABLE IF NOT EXISTS status_changes (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_kind  TEXT NOT NULL,
    subject_id    TEXT NOT NULL,
    step          TEXT NOT NULL,
    changed_on    TEXT NOT NULL,
    changed_by    TEXT NOT NULL,
    -- Why an earlier step was reopened; NULL for every other move.
    reason        TEXT
  );

  -- PRD 03: each saved version of a brief's answer. Only ever added; the
  -- newest per question is current.
  CREATE TABLE IF NOT EXISTS brief_answers (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id    TEXT NOT NULL REFERENCES features(id),
    question      TEXT NOT NULL,
    text          TEXT NOT NULL,
    changed_on    TEXT NOT NULL,
    changed_by    TEXT NOT NULL
  );

  -- What a feature aims to improve (decision log, 2026-11-30): up to three
  -- metric names, most important first, as a JSON array. Only ever added;
  -- the newest is current.
  CREATE TABLE IF NOT EXISTS brief_targets (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id    TEXT NOT NULL REFERENCES features(id),
    metrics       TEXT NOT NULL,
    changed_on    TEXT NOT NULL,
    changed_by    TEXT NOT NULL
  );

  -- The bar (PRD 03, R10) went on 2026-12-04: the company's goals judge a
  -- feature now. Its tables, company_bar and bar_estimates, stay in older
  -- databases, unread.

  -- PRD 05, R9: the company's settings for valuing a case. Only ever added;
  -- the newest is current. Decimals as text (core principle 5).
  CREATE TABLE IF NOT EXISTS company_valuation (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    annual_discount_rate TEXT NOT NULL,
    ev_sales_multiple    TEXT NOT NULL,
    source               TEXT NOT NULL,
    set_on               TEXT NOT NULL,
    set_by               TEXT NOT NULL
  );

  -- PRD 03, R4: screens and research files. The file itself is a BLOB, so the
  -- API and the MCP server share it through this one file. Hiding fills
  -- hidden_on and hidden_by; the row and the bytes stay.
  CREATE TABLE IF NOT EXISTS attachments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id    TEXT NOT NULL REFERENCES features(id),
    kind          TEXT NOT NULL,
    file_name     TEXT NOT NULL,
    media_type    TEXT NOT NULL,
    size_bytes    INTEGER NOT NULL,
    data          BLOB NOT NULL,
    title         TEXT NOT NULL,
    position      INTEGER NOT NULL,
    added_on      TEXT NOT NULL,
    added_by      TEXT NOT NULL,
    hidden_on     TEXT,
    hidden_by     TEXT
  );

  -- PRD 03, R7: why an accepted gap left "what's still missing". One row per
  -- gap at most, never changed.
  -- The closing is an analysis: what was found (finding), where it came
  -- from (source) and, when it changed the case, the assumption's values
  -- before and after (applied, as JSON; '' otherwise).
  CREATE TABLE IF NOT EXISTS gap_closures (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    suggestion_id INTEGER NOT NULL UNIQUE REFERENCES suggestions(id),
    reason        TEXT NOT NULL,
    finding       TEXT NOT NULL,
    source        TEXT NOT NULL,
    applied       TEXT NOT NULL,
    closed_on     TEXT NOT NULL,
    closed_by     TEXT NOT NULL
  );

  -- PRD 04: benchmark ranges the PM accepted for a product's levers. Only
  -- ever added; the newest per lever is current.
  CREATE TABLE IF NOT EXISTS lever_ranges (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id    TEXT NOT NULL REFERENCES products(id),
    lever         TEXT NOT NULL,
    -- benchmark (the analyst's, accepted) or estimate (the PM's own).
    origin        TEXT NOT NULL,
    low           TEXT NOT NULL,
    high          TEXT NOT NULL,
    source        TEXT NOT NULL,
    accepted_on   TEXT NOT NULL,
    accepted_by   TEXT NOT NULL
  );

  -- PRD 04, R4: levers a feature moves, accepted by the PM. Only ever added.
  CREATE TABLE IF NOT EXISTS lever_links (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id    TEXT NOT NULL REFERENCES features(id),
    lever         TEXT NOT NULL,
    -- "up" or "down": which way the feature moves the metric.
    direction     TEXT NOT NULL,
    why           TEXT NOT NULL,
    accepted_on   TEXT NOT NULL,
    accepted_by   TEXT NOT NULL
  );

  -- PRD 05, section R: value sizing. Only ever added; the newest row is
  -- current. The PM's rollout: launch month and months to full adoption.
  CREATE TABLE IF NOT EXISTS sizing_rollout (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id       TEXT NOT NULL REFERENCES features(id),
    launch_month     INTEGER NOT NULL,
    adoption_months  INTEGER NOT NULL,
    source           TEXT NOT NULL,
    reason           TEXT NOT NULL,
    changed_on       TEXT NOT NULL,
    changed_by       TEXT NOT NULL
  );

  -- A driver's goal ("driver:<lever>") or a cost line ("cost:<id>"): its
  -- frame and details as JSON, checked by zod when read.
  CREATE TABLE IF NOT EXISTS sizing_targets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id  TEXT NOT NULL REFERENCES features(id),
    target      TEXT NOT NULL,
    details     TEXT NOT NULL,
    reason      TEXT NOT NULL,
    changed_on  TEXT NOT NULL,
    changed_by  TEXT NOT NULL
  );

  -- Each factor's three values, owner, reason and the evidence it cites.
  CREATE TABLE IF NOT EXISTS sizing_values (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id  TEXT NOT NULL REFERENCES features(id),
    target      TEXT NOT NULL,
    factor_id   TEXT NOT NULL,
    "values"    TEXT NOT NULL,
    confidence  TEXT NOT NULL,
    source      TEXT NOT NULL,
    owner       TEXT NOT NULL,
    reason      TEXT NOT NULL,
    cites       TEXT NOT NULL,
    changed_on  TEXT NOT NULL,
    changed_by  TEXT NOT NULL
  );

  -- PRD 06, R5 and R8: a pitch frozen for approval. The case as it stood,
  -- as JSON (decimals as text); never changed after.
  CREATE TABLE IF NOT EXISTS pitch_versions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id  TEXT NOT NULL REFERENCES features(id),
    version     INTEGER NOT NULL,
    content     TEXT NOT NULL,
    frozen_on   TEXT NOT NULL,
    frozen_by   TEXT NOT NULL
  );

  -- The company forecast (founder, 2026-12-04): a feature joins it with one
  -- of its frozen pitch versions, or leaves it. Only ever added; the newest
  -- row per feature is current. included is 1 or 0.
  CREATE TABLE IF NOT EXISTS feature_forecast (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id  TEXT NOT NULL REFERENCES features(id),
    included    INTEGER NOT NULL CHECK (included IN (0, 1)),
    version     INTEGER,
    decided_on  TEXT NOT NULL,
    decided_by  TEXT NOT NULL
  );

  -- A new product's launch plan (PRD 08, R2): its levers' values before
  -- it has any figures. Only ever added; each lever's newest row counts.
  CREATE TABLE IF NOT EXISTS product_launch_plan (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  TEXT NOT NULL REFERENCES products(id),
    lever_id    TEXT NOT NULL,
    value       TEXT NOT NULL,
    source      TEXT NOT NULL,
    confidence  TEXT NOT NULL,
    entered_by  TEXT NOT NULL,
    entered_on  TEXT NOT NULL
  );

  -- Where a feature's money lands on its product's P&L (founder,
  -- 2026-12-04, "4B"). Only ever added; the newest row counts.
  CREATE TABLE IF NOT EXISTS feature_line_landings (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id       TEXT NOT NULL REFERENCES features(id),
    revenue_line_id  TEXT,
    cost_category    TEXT NOT NULL,
    cost_line_id     TEXT,
    decided_on       TEXT NOT NULL,
    decided_by       TEXT NOT NULL
  );

  -- A product's own P&L lines (founder, 2026-12-04): the product team
  -- proposes one, with its type (one of the five standard lines); Finance
  -- accepts or declines it. Only ever added; the newest decision counts.
  CREATE TABLE IF NOT EXISTS product_lines (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id   TEXT NOT NULL REFERENCES products(id),
    name         TEXT NOT NULL,
    category     TEXT NOT NULL,
    reason       TEXT NOT NULL,
    proposed_on  TEXT NOT NULL,
    proposed_by  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_line_decisions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    line_id     INTEGER NOT NULL REFERENCES product_lines(id),
    accepted    INTEGER NOT NULL CHECK (accepted IN (0, 1)),
    note        TEXT,
    decided_on  TEXT NOT NULL,
    decided_by  TEXT NOT NULL
  );

  -- PRD 02: the company's past statements as Finance uploaded them (the
  -- figures as JSON, decimals as text, each with its cell), and each
  -- sign-off of the profile they give. Only ever added.
  CREATE TABLE IF NOT EXISTS company_statements (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name    TEXT NOT NULL,
    rows         TEXT NOT NULL,
    uploaded_on  TEXT NOT NULL,
    uploaded_by  TEXT NOT NULL
  );

  -- PRD 02, R1: the company's registration details (Company › Overview),
  -- one record as JSON.
  CREATE TABLE IF NOT EXISTS company_details (
    id       INTEGER PRIMARY KEY CHECK (id = 1),
    content  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS company_profile_signoffs (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    statements_id  INTEGER NOT NULL REFERENCES company_statements(id),
    profile        TEXT NOT NULL,
    signed_on      TEXT NOT NULL,
    signed_by      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS company_goal_statements (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    text        TEXT NOT NULL,
    written_on  TEXT NOT NULL,
    written_by  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS company_goals (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    statement_id  INTEGER NOT NULL REFERENCES company_goal_statements(id),
    metric        TEXT NOT NULL,
    comparator    TEXT NOT NULL,
    value         TEXT NOT NULL,
    by_month      TEXT,
    title         TEXT NOT NULL,
    quote         TEXT NOT NULL,
    why           TEXT NOT NULL,
    proposed_by   TEXT NOT NULL,
    proposed_on   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS company_goal_events (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id  INTEGER NOT NULL REFERENCES company_goals(id),
    kind     TEXT NOT NULL,
    on_date  TEXT NOT NULL,
    by_name  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feature_goal_reviews (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    feature_id  TEXT NOT NULL REFERENCES features(id),
    goal_id     INTEGER NOT NULL REFERENCES company_goals(id),
    text        TEXT NOT NULL,
    written_on  TEXT NOT NULL,
    written_by  TEXT NOT NULL
  );
`;

// The version of SCHEMA, kept in the file itself (PRAGMA user_version).
// Version 1 was the prototype, which never set it, so its files read 0.
// We don't migrate old files: the demo file is rebuilt by `npm run demo`
// (tech spec 261118-app-structure). A new table needs no new version: on a
// file at this version, CREATE TABLE IF NOT EXISTS adds it. Raise it when a
// change can't be applied that way, such as a new or changed column.
// Version 3 (2026-11-18): user roles became "pm" and "finance", so a file
// holding "administrator" or "member" must be rebuilt.
// Version 4 (2026-11-18): a Head of Product manages access and Finance only
// reads, so a file with no Head of Product must be rebuilt; exceptions to
// the bar are gone.
// Version 5 (2026-11-18): a closed gap records its analysis (finding,
// source, the change applied), and gaps name their assumption.
// Version 6 (2026-11-20): reopening an earlier step records why
// (status_changes.reason).
// Version 7 (2026-11-30): the idea step merged into the brief, so a file
// holding a move to "idea" must be rebuilt.
// Version 8 (2026-11-30): a value driver says which way the feature moves
// its metric (lever_links.direction, and the proposals' payload).
export const SCHEMA_VERSION: number = 9;

// Thrown when a database file doesn't match this version of the code.
export class OutdatedDatabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutdatedDatabaseError";
  }
}

export function openDatabase(path: string): DatabaseSync {
  const database: DatabaseSync = new DatabaseSync(path);
  // SQLite ignores REFERENCES unless this is switched on for each connection.
  database.exec("PRAGMA foreign_keys = ON;");
  // Lets the API and the MCP server use the same file at the same time.
  database.exec("PRAGMA journal_mode = WAL;");
  prepareSchema(database);
  return database;
}

// Creates the tables in a new file, or checks that an existing file was made
// by this version of the code. Exported apart from openDatabase so a test can
// run it on a database it set up by hand.
export function prepareSchema(database: DatabaseSync): void {
  const version: number = readNumber(database, "PRAGMA user_version", "user_version");
  if (version === SCHEMA_VERSION) {
    // Still run it: IF NOT EXISTS makes it a no-op on a complete file.
    database.exec(SCHEMA);
    return;
  }
  if (version === 0 && countTables(database) === 0) {
    database.exec(SCHEMA);
    // PRAGMA can't take a "?" placeholder; the value is our own constant.
    database.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    return;
  }
  throw new OutdatedDatabaseError(
    `This database file is at schema version ${version}, but this version of the app needs ${SCHEMA_VERSION}. ` +
      "It was made by another version of the app: delete it, or run `npm run demo` to rebuild the demo file.",
  );
}

function countTables(database: DatabaseSync): number {
  return readNumber(database, "SELECT count(*) AS count FROM sqlite_master WHERE type = 'table'", "count");
}

// Runs a query that returns one row with one whole number in it.
function readNumber(database: DatabaseSync, sql: string, column: string): number {
  const row: unknown = database.prepare(sql).get();
  const parsed: Record<string, number> = z.record(z.string(), z.number().int()).parse(row);
  const value: number | undefined = parsed[column];
  if (value === undefined) {
    throw new Error(`Expected a column "${column}" from: ${sql}`);
  }
  return value;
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
