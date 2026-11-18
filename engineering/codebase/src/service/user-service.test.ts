import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { insertUser, readUser } from "../storage/users.ts";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "./errors.ts";
import { addUser, findSignedInUser, listUsers, removeUser } from "./user-service.ts";

const TODAY: string = "2026-11-18";

// Carla (finance) and Ana (pm), as in the demo.
function databaseWithTeam(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  insertUser(database, { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Carla Mendes" });
  insertUser(database, { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes" });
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
    removeUser(database, "ana-souza", signedIn(database, "carla-mendes"), TODAY);

    expect((): User => signedIn(database, "nobody")).toThrow(UnauthorizedError);
    expect((): User => signedIn(database, "ana-souza")).toThrow(UnauthorizedError);
  });
});

describe("addUser", (): void => {
  it("lets Finance add a PM, signed with her name", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const bruno: User = addUser(database, "  Bruno Lima ", "pm", signedIn(database, "carla-mendes"), TODAY);

    expect(bruno).toEqual({
      id: "bruno-lima",
      name: "Bruno Lima",
      role: "pm",
      addedOn: TODAY,
      addedBy: "Carla Mendes",
      removedOn: null,
      removedBy: null,
    });
    expect(listUsers(database).map((user: User): string => user.name)).toContain("Bruno Lima");
  });

  it("refuses a PM", (): void => {
    const database: DatabaseSync = databaseWithTeam();

    expect((): User => addUser(database, "Bruno Lima", "pm", signedIn(database, "ana-souza"), TODAY)).toThrow(ForbiddenError);
  });

  it("refuses an empty name and a name that already has access", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = signedIn(database, "carla-mendes");

    expect((): User => addUser(database, "   ", "pm", carla, TODAY)).toThrow(ValidationError);
    expect((): User => addUser(database, "Ana Souza", "pm", carla, TODAY)).toThrow(ConflictError);
  });

  it("makes a readable id without accents, and a new one when the name comes back", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = signedIn(database, "carla-mendes");
    addUser(database, "João Araújo", "pm", carla, TODAY);
    removeUser(database, "joao-araujo", carla, TODAY);

    expect(addUser(database, "João Araújo", "pm", carla, TODAY).id).toBe("joao-araujo-2");
  });
});

describe("removeUser", (): void => {
  it("takes the user off the list but keeps who they were", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    removeUser(database, "ana-souza", signedIn(database, "carla-mendes"), TODAY);

    expect(listUsers(database).map((user: User): string => user.name)).toEqual(["Carla Mendes"]);
    expect(readUser(database, "ana-souza")).toMatchObject({ name: "Ana Souza", removedOn: TODAY, removedBy: "Carla Mendes" });
  });

  it("refuses a PM, and an unknown or already removed user", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = signedIn(database, "carla-mendes");

    expect((): User => removeUser(database, "carla-mendes", signedIn(database, "ana-souza"), TODAY)).toThrow(ForbiddenError);
    expect((): User => removeUser(database, "nobody", carla, TODAY)).toThrow(NotFoundError);
    removeUser(database, "ana-souza", carla, TODAY);
    expect((): User => removeUser(database, "ana-souza", carla, TODAY)).toThrow(NotFoundError);
  });

  it("never removes the last Finance user", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = signedIn(database, "carla-mendes");

    expect((): User => removeUser(database, "carla-mendes", carla, TODAY)).toThrow(/only Finance user/);
  });

  it("lets a Finance user leave once there is another one", (): void => {
    const database: DatabaseSync = databaseWithTeam();
    const carla: User = signedIn(database, "carla-mendes");
    addUser(database, "Rafael Costa", "finance", carla, TODAY);

    expect(removeUser(database, "carla-mendes", carla, TODAY)).toMatchObject({ removedBy: "Carla Mendes" });
  });
});
