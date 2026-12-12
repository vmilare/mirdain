import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { MAX_ATTACHMENT_BYTES } from "../domain/attachment.ts";
import type { Attachment } from "../domain/attachment.ts";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import {
  addAttachment,
  getAttachmentFile,
  getAttachments,
  hideAttachment,
  moveAttachment,
  retitleAttachment,
} from "./attachment-service.ts";
import type { AttachmentFile } from "./attachment-service.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { addFeature, addProduct } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const TODAY: string = "2026-11-18";

// The smallest bytes each check accepts: a PNG signature, a JPEG start.
const PNG: Uint8Array = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPEG: Uint8Array = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const SURVEY: Uint8Array = new TextEncoder().encode("# Paying by chat\n\n31% of chatbot users say they would send a Pix by chat.");

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, ANA, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

function addScreen(database: DatabaseSync, caption: string): Attachment {
  return addAttachment(database, "pix", { kind: "screen", fileName: `${caption}.png`, title: caption }, PNG, ANA, TODAY);
}

function captionsOf(attachments: Attachment[]): string[] {
  const visible: Attachment[] = attachments.filter((item: Attachment): boolean => item.kind === "screen" && item.hiddenOn === null);
  return visible.map((item: Attachment): string => item.title);
}

describe("adding an attachment", (): void => {
  it("keeps a screen's bytes, type, size and caption, signed and dated", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const screen: Attachment = addAttachment(database, "pix", { kind: "screen", fileName: " draft.jpg ", title: " The assistant drafts the Pix " }, JPEG, ANA, TODAY);
    expect(screen).toMatchObject({
      featureId: "pix",
      kind: "screen",
      fileName: "draft.jpg",
      mediaType: "image/jpeg",
      sizeBytes: JPEG.length,
      title: "The assistant drafts the Pix",
      position: 1,
      addedOn: TODAY,
      addedBy: "Ana Souza",
      hiddenOn: null,
    });
    const file: AttachmentFile = getAttachmentFile(database, screen.id);
    expect(Array.from(file.data)).toEqual(Array.from(JPEG));
  });

  it("takes research as text, titled by its file name when no title is given", (): void => {
    const survey: Attachment = addAttachment(databaseWithPix(), "pix", { kind: "research", fileName: "survey.md", title: "" }, SURVEY, ANA, TODAY);
    expect(survey).toMatchObject({ mediaType: "text/markdown", title: "survey.md" });
  });

  it("numbers screens and research apart", (): void => {
    const database: DatabaseSync = databaseWithPix();
    addScreen(database, "One");
    addAttachment(database, "pix", { kind: "research", fileName: "survey.md", title: "Survey" }, SURVEY, ANA, TODAY);
    expect(addScreen(database, "Two").position).toBe(2);
  });

  it("refuses a screen that isn't an image, an empty or too big file, and an unknown feature", (): void => {
    const database: DatabaseSync = databaseWithPix();
    expect((): Attachment => addAttachment(database, "pix", { kind: "screen", fileName: "survey.md", title: "" }, SURVEY, ANA, TODAY)).toThrow(
      "A screen must be a PNG or JPEG image",
    );
    expect((): Attachment => addAttachment(database, "pix", { kind: "research", fileName: "x.md", title: "" }, new Uint8Array(0), ANA, TODAY)).toThrow(
      ValidationError,
    );
    const tooBig: Uint8Array = new Uint8Array(MAX_ATTACHMENT_BYTES + 1);
    tooBig.set(PNG);
    expect((): Attachment => addAttachment(database, "pix", { kind: "screen", fileName: "big.png", title: "" }, tooBig, ANA, TODAY)).toThrow(
      "larger than 5 MB",
    );
    expect((): Attachment => addScreen(databaseWithPix(), "x".repeat(201))).toThrow(ValidationError);
    expect((): Attachment => addAttachment(database, "nope", { kind: "screen", fileName: "a.png", title: "" }, PNG, ANA, TODAY)).toThrow(
      NotFoundError,
    );
  });
});

describe("the order of screens", (): void => {
  it("swaps with the neighbour, and stays put at either end", (): void => {
    const database: DatabaseSync = databaseWithPix();
    addScreen(database, "Draft");
    const confirm: Attachment = addScreen(database, "Confirm");
    addScreen(database, "Receipt");

    expect(captionsOf(moveAttachment(database, confirm.id, "up"))).toEqual(["Confirm", "Draft", "Receipt"]);
    expect(captionsOf(moveAttachment(database, confirm.id, "up"))).toEqual(["Confirm", "Draft", "Receipt"]);
    expect(captionsOf(moveAttachment(database, confirm.id, "down"))).toEqual(["Draft", "Confirm", "Receipt"]);
  });

  it("skips hidden screens", (): void => {
    const database: DatabaseSync = databaseWithPix();
    addScreen(database, "Draft");
    const old: Attachment = addScreen(database, "Old");
    const confirm: Attachment = addScreen(database, "Confirm");
    hideAttachment(database, old.id, ANA, TODAY);
    expect(captionsOf(moveAttachment(database, confirm.id, "up"))).toEqual(["Confirm", "Draft"]);
  });
});

describe("hiding and captions", (): void => {
  it("hides a file but keeps it, its bytes and who hid it", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const screen: Attachment = addScreen(database, "Draft");
    hideAttachment(database, screen.id, ANA, "2026-11-19");
    hideAttachment(database, screen.id, ANA, "2026-11-20");

    const kept: Attachment[] = getAttachments(database, "pix");
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ hiddenOn: "2026-11-19", hiddenBy: "Ana Souza" });
    expect(getAttachmentFile(database, screen.id).data.length).toBe(PNG.length);
  });

  it("changes a caption, and refuses an unknown attachment", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const screen: Attachment = addScreen(database, "Draft");
    expect(retitleAttachment(database, screen.id, "The assistant drafts the Pix").title).toBe("The assistant drafts the Pix");
    expect((): AttachmentFile => getAttachmentFile(database, 999)).toThrow(NotFoundError);
  });
});
