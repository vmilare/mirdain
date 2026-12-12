import type { IsoDate } from "./assumption.ts";

// ---- Attachments of a brief (PRD 03, R4) ----
//
// The change (screens, in order, each with a caption) and research (files,
// each with a title). Hiding one takes it off the brief but keeps the file
// and its record (core principle 2).

export type AttachmentKind = "screen" | "research";

// The file types we accept. Screens are images only; research can be any
// of them (decision log, 2026-11-18).
export const SCREEN_TYPES = ["image/png", "image/jpeg"] as const;
export const RESEARCH_TYPES = ["image/png", "image/jpeg", "application/pdf", "text/markdown", "text/plain", "text/csv"] as const;

export type MediaType = (typeof RESEARCH_TYPES)[number];

// Big enough for a phone screenshot or a survey PDF; small enough to keep
// the demo's one database file light.
export const MAX_ATTACHMENT_BYTES: number = 5 * 1024 * 1024;

export interface Attachment {
  id: number;
  featureId: string;
  kind: AttachmentKind;
  fileName: string;
  mediaType: MediaType;
  sizeBytes: number;
  // A screen's caption or a research file's title. May be empty for a screen.
  title: string;
  // Order within its kind on the feature: 1, 2, 3...
  position: number;
  addedOn: IsoDate;
  addedBy: string;
  // Both null while it's on the brief.
  hiddenOn: IsoDate | null;
  hiddenBy: string | null;
}
