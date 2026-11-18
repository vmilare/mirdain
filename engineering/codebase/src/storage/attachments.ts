import type { DatabaseSync, StatementResultingChanges } from "node:sqlite";
import { z } from "zod";
import { RESEARCH_TYPES } from "../domain/attachment.ts";
import type { Attachment, AttachmentKind, MediaType } from "../domain/attachment.ts";
import type { IsoDate } from "../domain/assumption.ts";
import { isoDateSchema } from "../io/schemas.ts";

// A brief's screens and research files (PRD 03, R4). Lists never read the
// bytes; only readAttachmentData does, one file at a time.

export type NewAttachment = Omit<Attachment, "id" | "hiddenOn" | "hiddenBy">;

interface AttachmentRow {
  id: number;
  feature_id: string;
  kind: AttachmentKind;
  file_name: string;
  media_type: MediaType;
  size_bytes: number;
  title: string;
  position: number;
  added_on: string;
  added_by: string;
  hidden_on: string | null;
  hidden_by: string | null;
}

const attachmentRowSchema: z.ZodType<AttachmentRow> = z.object({
  id: z.number().int(),
  feature_id: z.string(),
  kind: z.enum(["screen", "research"]),
  file_name: z.string(),
  media_type: z.enum(RESEARCH_TYPES),
  size_bytes: z.number().int(),
  title: z.string(),
  position: z.number().int(),
  added_on: isoDateSchema,
  added_by: z.string(),
  hidden_on: isoDateSchema.nullable(),
  hidden_by: z.string().nullable(),
});

// Every column but the bytes.
const COLUMNS: string =
  "id, feature_id, kind, file_name, media_type, size_bytes, title, position, added_on, added_by, hidden_on, hidden_by";

// Returns the new attachment's id.
export function insertAttachment(database: DatabaseSync, attachment: NewAttachment, data: Uint8Array): number {
  const result: StatementResultingChanges = database
    .prepare(
      `INSERT INTO attachments
         (feature_id, kind, file_name, media_type, size_bytes, data, title, position, added_on, added_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      attachment.featureId,
      attachment.kind,
      attachment.fileName,
      attachment.mediaType,
      attachment.sizeBytes,
      data,
      attachment.title,
      attachment.position,
      attachment.addedOn,
      attachment.addedBy,
    );
  return Number(result.lastInsertRowid);
}

export function readAttachment(database: DatabaseSync, id: number): Attachment | null {
  const row: unknown = database.prepare(`SELECT ${COLUMNS} FROM attachments WHERE id = ?`).get(id);
  return row === undefined ? null : toAttachment(attachmentRowSchema.parse(row));
}

// A feature's attachments, hidden ones included, by kind and then position.
export function listAttachments(database: DatabaseSync, featureId: string): Attachment[] {
  const rows: unknown[] = database
    .prepare(`SELECT ${COLUMNS} FROM attachments WHERE feature_id = ? ORDER BY kind, position, id`)
    .all(featureId);
  const attachments: Attachment[] = [];
  for (const row of rows) {
    attachments.push(toAttachment(attachmentRowSchema.parse(row)));
  }
  return attachments;
}

// The file's bytes. node:sqlite returns a BLOB as a Uint8Array.
export function readAttachmentData(database: DatabaseSync, id: number): Uint8Array | null {
  const row: unknown = database.prepare("SELECT data FROM attachments WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  const parsed: { data: Uint8Array } = z.object({ data: z.instanceof(Uint8Array) }).parse(row);
  return parsed.data;
}

// The next free position for a kind on a feature: one past the largest.
export function nextAttachmentPosition(database: DatabaseSync, featureId: string, kind: AttachmentKind): number {
  const row: unknown = database
    .prepare("SELECT COALESCE(MAX(position), 0) + 1 AS next FROM attachments WHERE feature_id = ? AND kind = ?")
    .get(featureId, kind);
  return z.object({ next: z.number().int() }).parse(row).next;
}

export function updateAttachmentTitle(database: DatabaseSync, id: number, title: string): void {
  database.prepare("UPDATE attachments SET title = ? WHERE id = ?").run(title, id);
}

export function updateAttachmentPosition(database: DatabaseSync, id: number, position: number): void {
  database.prepare("UPDATE attachments SET position = ? WHERE id = ?").run(position, id);
}

// Filled once: hiding an attachment that's already hidden changes nothing.
export function markAttachmentHidden(database: DatabaseSync, id: number, hiddenOn: IsoDate, hiddenBy: string): void {
  database
    .prepare("UPDATE attachments SET hidden_on = ?, hidden_by = ? WHERE id = ? AND hidden_on IS NULL")
    .run(hiddenOn, hiddenBy, id);
}

function toAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    featureId: row.feature_id,
    kind: row.kind,
    fileName: row.file_name,
    mediaType: row.media_type,
    sizeBytes: row.size_bytes,
    title: row.title,
    position: row.position,
    addedOn: row.added_on,
    addedBy: row.added_by,
    hiddenOn: row.hidden_on,
    hiddenBy: row.hidden_by,
  };
}
