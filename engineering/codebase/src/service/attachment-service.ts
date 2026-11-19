import type { DatabaseSync } from "node:sqlite";
import { MAX_ATTACHMENT_BYTES, SCREEN_TYPES } from "../domain/attachment.ts";
import type { Attachment, AttachmentKind, MediaType } from "../domain/attachment.ts";
import type { IsoDate } from "../domain/assumption.ts";
import type { Feature, User } from "../domain/portfolio.ts";
import { detectMediaType } from "../io/file-type.ts";
import {
  insertAttachment,
  listAttachments,
  markAttachmentHidden,
  nextAttachmentPosition,
  readAttachment,
  readAttachmentData,
  updateAttachmentPosition,
  updateAttachmentTitle,
} from "../storage/attachments.ts";
import { inTransaction } from "../storage/database.ts";
import { readFeature } from "../storage/portfolio.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { closeScreenRequests } from "./missing-service.ts";

// The brief's screens and research files (PRD 03, R4, tech spec FR8 to
// FR10): add, list, read, caption, reorder and hide. Any signed-in user.

export const MAX_TITLE_LENGTH: number = 200;

export type MoveDirection = "up" | "down";

export interface NewUpload {
  kind: AttachmentKind;
  fileName: string;
  title: string;
}

export interface AttachmentFile {
  attachment: Attachment;
  data: Uint8Array;
}

export function addAttachment(
  database: DatabaseSync,
  featureId: string,
  upload: NewUpload,
  data: Uint8Array,
  by: User,
  today: IsoDate,
): Attachment {
  requireFeature(database, featureId);
  const mediaType: MediaType = requireAcceptedType(upload.kind, upload.fileName, data);
  const fileName: string = upload.fileName.trim();
  const id: number = insertAttachment(
    database,
    {
      featureId: featureId,
      kind: upload.kind,
      fileName: fileName,
      mediaType: mediaType,
      sizeBytes: data.length,
      title: cleanTitle(upload.kind, upload.title, fileName),
      position: nextAttachmentPosition(database, featureId, upload.kind),
      addedOn: today,
      addedBy: by.name,
    },
    data,
  );
  // A new screen answers the analyst's open requests for one (PRD 03, R9).
  const attachment: Attachment = requireAttachment(database, id);
  if (upload.kind === "screen") {
    const label: string = attachment.title === "" ? attachment.fileName : attachment.title;
    closeScreenRequests(database, featureId, `screen ${attachment.position}, "${label}"`, by, today);
  }
  return attachment;
}

// Hidden ones included: the screen shows them apart, struck through.
export function getAttachments(database: DatabaseSync, featureId: string): Attachment[] {
  requireFeature(database, featureId);
  return listAttachments(database, featureId);
}

export function getAttachmentFile(database: DatabaseSync, id: number): AttachmentFile {
  const attachment: Attachment = requireAttachment(database, id);
  const data: Uint8Array | null = readAttachmentData(database, id);
  if (data === null) {
    throw new NotFoundError(`No file for attachment ${id}`);
  }
  return { attachment: attachment, data: data };
}

export function retitleAttachment(database: DatabaseSync, id: number, title: string): Attachment {
  const attachment: Attachment = requireAttachment(database, id);
  updateAttachmentTitle(database, id, cleanTitle(attachment.kind, title, attachment.fileName));
  return requireAttachment(database, id);
}

// Swaps places with the visible neighbour of the same kind. At either end,
// it stays where it is.
export function moveAttachment(database: DatabaseSync, id: number, direction: MoveDirection): Attachment[] {
  const attachment: Attachment = requireAttachment(database, id);
  const line: Attachment[] = visibleOfKind(listAttachments(database, attachment.featureId), attachment.kind);
  const index: number = line.findIndex((item: Attachment): boolean => item.id === id);
  const neighbour: Attachment | undefined = line[direction === "up" ? index - 1 : index + 1];
  if (index !== -1 && neighbour !== undefined) {
    inTransaction(database, (): void => {
      updateAttachmentPosition(database, attachment.id, neighbour.position);
      updateAttachmentPosition(database, neighbour.id, attachment.position);
    });
  }
  return listAttachments(database, attachment.featureId);
}

export function hideAttachment(database: DatabaseSync, id: number, by: User, today: IsoDate): Attachment {
  requireAttachment(database, id);
  markAttachmentHidden(database, id, today, by.name);
  return requireAttachment(database, id);
}

// ---- Helpers ----

function requireAcceptedType(kind: AttachmentKind, fileName: string, data: Uint8Array): MediaType {
  if (data.length === 0) {
    throw new ValidationError("The file is empty");
  }
  if (data.length > MAX_ATTACHMENT_BYTES) {
    throw new ValidationError("The file is larger than 5 MB");
  }
  const mediaType: MediaType | null = detectMediaType(data, fileName);
  if (kind === "screen" && (mediaType === null || !isScreenType(mediaType))) {
    throw new ValidationError("A screen must be a PNG or JPEG image");
  }
  if (mediaType === null) {
    throw new ValidationError("Attach a PNG, JPEG, PDF, Markdown, TXT or CSV file");
  }
  return mediaType;
}

function isScreenType(mediaType: MediaType): boolean {
  for (const screenType of SCREEN_TYPES) {
    if (screenType === mediaType) {
      return true;
    }
  }
  return false;
}

// A screen's caption may be empty; a research file needs a title, so it
// falls back to the file's name.
function cleanTitle(kind: AttachmentKind, title: string, fileName: string): string {
  const clean: string = title.trim();
  if (clean.length > MAX_TITLE_LENGTH) {
    throw new ValidationError(`Keep the title under ${MAX_TITLE_LENGTH} characters`);
  }
  if (clean === "" && kind === "research") {
    return fileName;
  }
  return clean;
}

function visibleOfKind(attachments: Attachment[], kind: AttachmentKind): Attachment[] {
  return attachments.filter((item: Attachment): boolean => item.kind === kind && item.hiddenOn === null);
}

function requireAttachment(database: DatabaseSync, id: number): Attachment {
  const attachment: Attachment | null = readAttachment(database, id);
  if (attachment === null) {
    throw new NotFoundError(`No attachment ${id}`);
  }
  return attachment;
}

function requireFeature(database: DatabaseSync, featureId: string): Feature {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return feature;
}
