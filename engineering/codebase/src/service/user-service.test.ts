import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { insertUser, readUser } from "../storage/users.ts";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "./errors.ts";
import { addUser, findSignedInUser, listUsers, removeUser } from "./user-service.ts";

const TODAY: string = "2026-11-18";

// Rafael (Head of Product) and Ana (PM), as in the demo.
function databaseWithTeam(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  insertUser(database, { id: "rafael-costa", name: "Rafael Costa", role: "head-of-product", addedOn: "2026-10-20", addedBy: "Rafael Costa" });
  insertUser(database, { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa" });
  return database;
}

function signedIn(database: DatabaseSync, userId: string): User {
  return findSignedInUser(database, userId);
}

describe("findSignedInUser", (): void => {
  it("finds a current user", (): void => {
    expect(signedIn(databaseWithTeam(), "ana-souza")).toMatchObject({ name: "Ana Souza", role: "pm" });
  });

  it("refuses an unknown id and a removed user", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    removeUser(database, "ana-souza", signedIn(database, "rafael-costa"), TODAY);

    expect((): User => signedIn(database, "nobody")).toThrow(UnauthorizedError);
    expect((): User => signedIn(database, "ana-souza")).toThrow(UnauthorizedError);
  });
});

describe("addUser", (): void => {
  it("lets the Head of Product add a PM, signed with his name", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const bruno: User = addUser(database, "  Bruno Lima ", "pm", signedIn(database, "rafael-costa"), TODAY);

    expect(bruno).toEqual({
      id: "bruno-lima",
      name: "Bruno Lima",
      role: "pm",
      addedOn: TODAY,
      addedBy: "Rafael Costa",
      removedOn: null,
      removedBy: null,
    });
    expect(listUsers(database).map((user: User): string => user.name)).toContain("Bruno Lima");
  });

  it("refuses a PM and Finance", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = addUser(database, "Carla Mendes", "finance", signedIn(database, "rafael-costa"), TODAY);

    expect((): User => addUser(database, "Bruno Lima", "pm", signedIn(database, "ana-souza"), TODAY)).toThrow(ForbiddenError);
    expect((): User => addUser(database, "Bruno Lima", "pm", carla, TODAY)).toThrow(ForbiddenError);
  });

  it("refuses an empty name and a name that already has access", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const rafael: User = signedIn(database, "rafael-costa");

    expect((): User => addUser(database, "   ", "pm", rafael, TODAY)).toThrow(ValidationError);
    expect((): User => addUser(database, "Ana Souza", "pm", rafael, TODAY)).toThrow(ConflictError);
  });

  it("makes a readable id without accents, and a new one when the name comes back", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const rafael: User = signedIn(database, "rafael-costa");
    addUser(database, "João Araújo", "pm", rafael, TODAY);
    removeUser(database, "joao-araujo", rafael, TODAY);

    expect(addUser(database, "João Araújo", "pm", rafael, TODAY).id).toBe("joao-araujo-2");
  });
});

describe("removeUser", (): void => {
  it("takes the user off the list but keeps who they were", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    removeUser(database, "ana-souza", signedIn(database, "rafael-costa"), TODAY);

    expect(listUsers(database).map((user: User): string => user.name)).toEqual(["Rafael Costa"]);
    expect(readUser(database, "ana-souza")).toMatchObject({ name: "Ana Souza", removedOn: TODAY, removedBy: "Rafael Costa" });
  });

  it("refuses a PM, and an unknown or already removed user", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const rafael: User = signedIn(database, "rafael-costa");

    expect((): User => removeUser(database, "rafael-costa", signedIn(database, "ana-souza"), TODAY)).toThrow(ForbiddenError);
    expect((): User => removeUser(database, "nobody", rafael, TODAY)).toThrow(NotFoundError);
    removeUser(database, "ana-souza", rafael, TODAY);
    expect((): User => removeUser(database, "ana-souza", rafael, TODAY)).toThrow(NotFoundError);
  });

  it("never removes the last Head of Product", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const rafael: User = signedIn(database, "rafael-costa");

    expect((): User => removeUser(database, "rafael-costa", rafael, TODAY)).toThrow(/only Head of Product/);
  });

  it("lets a Head of Product leave once there is another one", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const rafael: User = signedIn(database, "rafael-costa");
    addUser(database, "Bianca Rocha", "head-of-product", rafael, TODAY);

    expect(removeUser(database, "rafael-costa", rafael, TODAY)).toMatchObject({ removedBy: "Rafael Costa" });
  });
});
