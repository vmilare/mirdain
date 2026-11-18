import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { OutdatedDatabaseError, openDatabase, prepareSchema, SCHEMA_VERSION } from "./database.ts";

function versionOf(database: DatabaseSync): unknown {
  return database.prepare("PRAGMA user_version").get();
}

describe("prepareSchema", (): void => {
  it("creates the tables in a new file and records the version", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");

    expect(versionOf(database)).toEqual({ user_version: SCHEMA_VERSION });
    expect(database.prepare("SELECT count(*) AS count FROM users").get()).toEqual({ count: 0 });
  });

  it("opens a file that is already at this version", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");

    expect((): void => prepareSchema(database)).not.toThrow();
  });

  it("refuses a file made before the schema had a version", (): void => {
    // A prototype file: it has tables but never set user_version.
    const database: DatabaseSync = new DatabaseSync(":memory:");
    database.exec("CREATE TABLE initiatives (id TEXT PRIMARY KEY);");

    expect((): void => prepareSchema(database)).toThrow(OutdatedDatabaseError);
    expect((): void => prepareSchema(database)).toThrow(/npm run demo/);
  });

  it("refuses a file made by a newer version", (): void => {
    const database: DatabaseSync = new DatabaseSync(":memory:");
    database.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1};`);

    expect((): void => prepareSchema(database)).toThrow(`schema version ${SCHEMA_VERSION + 1}`);
  });
});
