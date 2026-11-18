import { describe, expect, it } from "vitest";
import { detectMediaType, isTextType } from "./file-type.ts";

function bytesOf(...values: number[]): Uint8Array {
  return new Uint8Array(values);
}

function textBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

const PNG_START: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe("detectMediaType", (): void => {
  it("knows a PNG, a JPEG and a PDF by their first bytes, whatever their name", (): void => {
    expect(detectMediaType(bytesOf(...PNG_START, 0, 0, 0, 13), "screen.png")).toBe("image/png");
    expect(detectMediaType(bytesOf(0xff, 0xd8, 0xff, 0xe0, 0x00), "photo.jpg")).toBe("image/jpeg");
    expect(detectMediaType(textBytes("%PDF-1.7\n..."), "survey.pdf")).toBe("application/pdf");
    // A PNG named .pdf is still a PNG: the bytes win.
    expect(detectMediaType(bytesOf(...PNG_START), "survey.pdf")).toBe("image/png");
  });

  it("refuses a file renamed to look like an image", (): void => {
    // A .docx (a zip file) starts with "PK".
    expect(detectMediaType(bytesOf(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00), "screen.png")).toBeNull();
    // Too short to hold the whole signature.
    expect(detectMediaType(bytesOf(0x89, 0x50, 0x4e), "screen.png")).toBeNull();
  });

  it("takes text by its extension, when the bytes really are text", (): void => {
    expect(detectMediaType(textBytes("# Survey\n31% would send a Pix by chat."), "survey.md")).toBe("text/markdown");
    expect(detectMediaType(textBytes("Notas: ação, conversão"), "NOTES.TXT")).toBe("text/plain");
    expect(detectMediaType(textBytes("month,users\n2026-10,4000000"), "data.csv")).toBe("text/csv");
  });

  it("refuses binary bytes behind a text name, and names we don't take", (): void => {
    expect(detectMediaType(bytesOf(0x41, 0x00, 0x42), "notes.txt")).toBeNull();
    // 0xC3 starts a two-byte UTF-8 character; 0x28 can't be its second byte.
    expect(detectMediaType(bytesOf(0xc3, 0x28), "notes.txt")).toBeNull();
    expect(detectMediaType(textBytes("plain words"), "deck.pptx")).toBeNull();
    expect(detectMediaType(textBytes("plain words"), "README")).toBeNull();
  });
});

describe("isTextType", (): void => {
  it("is true for Markdown, plain text and CSV only", (): void => {
    expect(isTextType("text/markdown")).toBe(true);
    expect(isTextType("text/csv")).toBe(true);
    expect(isTextType("application/pdf")).toBe(false);
    expect(isTextType("image/png")).toBe(false);
  });
});
