import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import type { NewUser, User, UserRole } from "../domain/portfolio.ts";
import { isoDateSchema, userRoleSchema } from "../io/schemas.ts";

// The people who can sign in. A user is never deleted: removing one only
// records when and by whom, so every change they made still names someone
// who existed (PRD 01, R15).

interface UserRow {
  id: string;
  name: string;
  role: UserRole;
  added_on: string;
  added_by: string;
  removed_on: string | null;
  removed_by: string | null;
}

const userRowSchema: z.ZodType<UserRow> = z.object({
  id: z.string(),
  name: z.string(),
  role: userRoleSchema,
  added_on: isoDateSchema,
  added_by: z.string(),
  removed_on: isoDateSchema.nullable(),
  removed_by: z.string().nullable(),
});

function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    addedOn: row.added_on,
    addedBy: row.added_by,
    removedOn: row.removed_on,
    removedBy: row.removed_by,
  };
}

// Throws SQLite's UNIQUE error if a current user already has this name.
export function insertUser(database: DatabaseSync, user: NewUser): void {
  database
    .prepare("INSERT INTO users (id, name, role, added_on, added_by) VALUES (?, ?, ?, ?, ?)")
    .run(user.id, user.name, user.role, user.addedOn, user.addedBy);
}

// Removed users too: their id still appears on the changes they made.
export function readUser(database: DatabaseSync, id: string): User | null {
  const row: unknown = database.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toUser(userRowSchema.parse(row));
}

// The people who can sign in now, in the order they were added.
export function listCurrentUsers(database: DatabaseSync): User[] {
  const rows: unknown[] = database
    .prepare("SELECT * FROM users WHERE removed_on IS NULL ORDER BY added_on, rowid")
    .all();
  return rows.map((row: unknown): User => toUser(userRowSchema.parse(row)));
}

// Marks a current user as removed. Returns false if there is no such user or
// they were already removed, so the first removal's date and name are kept.
export function markUserRemoved(database: DatabaseSync, id: string, removedOn: IsoDate, removedBy: string): boolean {
  const result: { changes: number | bigint } = database
    .prepare("UPDATE users SET removed_on = ?, removed_by = ? WHERE id = ? AND removed_on IS NULL")
    .run(removedOn, removedBy, id);
  return Number(result.changes) > 0;
}
