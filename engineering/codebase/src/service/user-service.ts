import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { User, UserRole } from "../domain/portfolio.ts";
import { insertUser, listCurrentUsers, markUserRemoved, readUser } from "../storage/users.ts";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "./errors.ts";

// Who can sign in, and the rules for changing that (PRD 01, R15): only the
// administrator adds and removes users, and there is always at least one
// administrator left.

export function listUsers(database: DatabaseSync): User[] {
  return listCurrentUsers(database);
}

// The user behind a request. Anyone unknown or removed can't sign changes.
export function findSignedInUser(database: DatabaseSync, userId: string): User {
  const user: User | null = readUser(database, userId);
  if (user === null || user.removedOn !== null) {
    throw new UnauthorizedError("That user can't make changes. Sign in again.");
  }
  return user;
}

export function addUser(database: DatabaseSync, name: string, role: UserRole, by: User, today: IsoDate): User {
  requireAdministrator(by);
  const cleanName: string = name.trim();
  if (cleanName === "") {
    throw new ValidationError("A user needs a name");
  }
  for (const current of listCurrentUsers(database)) {
    if (current.name === cleanName) {
      throw new ConflictError(`${cleanName} already has access`);
    }
  }
  const id: string = freeIdFor(database, cleanName);
  insertUser(database, { id: id, name: cleanName, role: role, addedOn: today, addedBy: by.name });
  return requireUser(database, id);
}

export function removeUser(database: DatabaseSync, userId: string, by: User, today: IsoDate): User {
  requireAdministrator(by);
  const user: User | null = readUser(database, userId);
  if (user === null || user.removedOn !== null) {
    throw new NotFoundError(`No current user "${userId}"`);
  }
  if (user.role === "administrator" && countAdministrators(database) === 1) {
    throw new ConflictError(`${user.name} is the only administrator. Make someone else administrator first.`);
  }
  markUserRemoved(database, userId, today, by.name);
  return requireUser(database, userId);
}

function requireAdministrator(user: User): void {
  if (user.role !== "administrator") {
    throw new ForbiddenError("Only the administrator can add or remove users");
  }
}

function requireUser(database: DatabaseSync, userId: string): User {
  const user: User | null = readUser(database, userId);
  if (user === null) {
    throw new NotFoundError(`No user "${userId}"`);
  }
  return user;
}

function countAdministrators(database: DatabaseSync): number {
  let count: number = 0;
  for (const user of listCurrentUsers(database)) {
    if (user.role === "administrator") {
      count += 1;
    }
  }
  return count;
}

// "Ana Souza" → "ana-souza"; "Ana Souza" again (after a removal) →
// "ana-souza-2". Readable ids make the database and the tests easy to read,
// and they never change once given, even if the user is removed.
function freeIdFor(database: DatabaseSync, name: string): string {
  const base: string = slugOf(name);
  let candidate: string = base;
  let suffix: number = 2;
  while (readUser(database, candidate) !== null) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function slugOf(name: string): string {
  // NFD splits "ã" into "a" plus a combining tilde (U+0303); the combining
  // marks (U+0300 to U+036F) are then dropped, leaving plain letters.
  const withoutAccents: string = name.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const slug: string = withoutAccents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug === "" ? "user" : slug;
}
