import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { HeadOfProductUser, User, UserRole } from "../domain/portfolio.ts";
import { insertUser, listCurrentUsers, markUserRemoved, readUser } from "../storage/users.ts";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "./errors.ts";
import { readableId } from "./ids.ts";

// Who can sign in, and the rules for changing that (PRD 01, R15, with the
// roles of 2026-11-18): only the Head of Product adds and removes users, and
// there is always at least one Head of Product left, or nobody could manage
// access again. Finance only reads (signed-in.ts refuses its changes).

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
  requireHeadOfProduct(by, "Only the Head of Product adds or removes users");
  const cleanName: string = name.trim();
  if (cleanName === "") {
    throw new ValidationError("A user needs a name");
  }
  for (const current of listCurrentUsers(database)) {
    if (current.name === cleanName) {
      throw new ConflictError(`${cleanName} already has access`);
    }
  }
  // A removed user's id stays taken: their past changes still point to it.
  const id: string = readableId(cleanName, (candidate: string): boolean => readUser(database, candidate) !== null);
  insertUser(database, { id: id, name: cleanName, role: role, addedOn: today, addedBy: by.name });
  return requireUser(database, id);
}

export function removeUser(database: DatabaseSync, userId: string, by: User, today: IsoDate): User {
  requireHeadOfProduct(by, "Only the Head of Product adds or removes users");
  const user: User | null = readUser(database, userId);
  if (user === null || user.removedOn !== null) {
    throw new NotFoundError(`No current user "${userId}"`);
  }
  if (user.role === "head-of-product" && countHeadsOfProduct(database) === 1) {
    throw new ConflictError(`${user.name} is the only Head of Product. Add another one first.`);
  }
  markUserRemoved(database, userId, today, by.name);
  return requireUser(database, userId);
}

// Exported because the Head of Product also writes the company's goals
// (company-goals-service.ts). `action` says what was refused.
//
// An assertion function: `asserts user is HeadOfProductUser` tells the
// checker that if this returns at all (it throws otherwise), `user` is a
// HeadOfProductUser from here on, in the caller's code too.
export function requireHeadOfProduct(user: User, action: string): asserts user is HeadOfProductUser {
  if (user.role !== "head-of-product") {
    throw new ForbiddenError(action);
  }
}

function requireUser(database: DatabaseSync, userId: string): User {
  const user: User | null = readUser(database, userId);
  if (user === null) {
    throw new NotFoundError(`No user "${userId}"`);
  }
  return user;
}

function countHeadsOfProduct(database: DatabaseSync): number {
  let count: number = 0;
  for (const user of listCurrentUsers(database)) {
    if (user.role === "head-of-product") {
      count += 1;
    }
  }
  return count;
}
