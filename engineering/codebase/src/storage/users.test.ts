import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { NewUser, User } from "../domain/portfolio.ts";
import { openDatabase } from "./database.ts";
import { insertUser, listCurrentUsers, markUserRemoved, readUser } from "./users.ts";

const CARLA: NewUser = { id: "carla", name: "Carla Mendes", role: "administrator", addedOn: "2026-10-20", addedBy: "Carla Mendes" };
const ANA: NewUser = { id: "ana", name: "Ana Souza", role: "member", addedOn: "2026-10-20", addedBy: "Carla Mendes" };
const BRUNO: NewUser = { id: "bruno", name: "Bruno Lima", role: "member", addedOn: "2026-11-18", addedBy: "Carla Mendes" };

function databaseWithUsers(users: NewUser[]): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  for (const user of users) {
    insertUser(database, user);
  }
  return database;
}

function names(users: User[]): string[] {
  return users.map((user: User): string => user.name);
}

describe("users", (): void => {
  it("reads back a new user, not yet removed", (): void => {
    const database: DatabaseSync = databaseWithUsers([CARLA]);

    expect(readUser(database, "carla")).toEqual({ ...CARLA, removedOn: null, removedBy: null });
    expect(readUser(database, "nope")).toBeNull();
  });

  it("lists current users in the order they were added", (): void => {
    const database: DatabaseSync = databaseWithUsers([CARLA, ANA, BRUNO]);

    expect(names(listCurrentUsers(database))).toEqual(["Carla Mendes", "Ana Souza", "Bruno Lima"]);
  });

  it("refuses a second current user with the same name", (): void => {
    const database: DatabaseSync = databaseWithUsers([ANA]);

    expect((): void => insertUser(database, { ...BRUNO, name: "Ana Souza" })).toThrow(/UNIQUE/);
  });
});

describe("removing a user", (): void => {
  it("keeps the row but takes them off the current list", (): void => {
    const database: DatabaseSync = databaseWithUsers([CARLA, BRUNO]);

    expect(markUserRemoved(database, "bruno", "2026-11-19", "Carla Mendes")).toBe(true);
    expect(names(listCurrentUsers(database))).toEqual(["Carla Mendes"]);
    expect(readUser(database, "bruno")).toMatchObject({ name: "Bruno Lima", removedOn: "2026-11-19", removedBy: "Carla Mendes" });
  });

  it("keeps the first removal if asked twice", (): void => {
    const database: DatabaseSync = databaseWithUsers([CARLA, BRUNO]);
    markUserRemoved(database, "bruno", "2026-11-19", "Carla Mendes");

    expect(markUserRemoved(database, "bruno", "2026-11-20", "Someone else")).toBe(false);
    expect(readUser(database, "bruno")).toMatchObject({ removedOn: "2026-11-19" });
  });

  it("frees the name for someone new", (): void => {
    const database: DatabaseSync = databaseWithUsers([CARLA, BRUNO]);
    markUserRemoved(database, "bruno", "2026-11-19", "Carla Mendes");

    expect((): void => insertUser(database, { ...BRUNO, id: "bruno-2" })).not.toThrow();
  });
});
