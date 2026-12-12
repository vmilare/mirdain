import type { MediaType } from "../domain/attachment.ts";

// Tells what a file really is from its bytes, not from its name.
//
// Many file formats start with a fixed sequence of bytes, a "magic
// number", put there so programs can recognise them. A file renamed from
// `notes.docx` to `notes.png` still starts like a Word file, so checking
// the first bytes catches it; checking the name wouldn't.
//
// Plain text has no magic number. For it we trust the extension, then
// check that the bytes really are text: valid UTF-8, with no zero bytes
// (which text never has and binary files almost always do).

interface Signature {
  mediaType: MediaType;
  bytes: number[];
}

// PNG: \x89 "PNG" \r \n \x1a \n. JPEG: FF D8 FF. PDF: "%PDF-".
const SIGNATURES: Signature[] = [
  { mediaType: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mediaType: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mediaType: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
];

const TEXT_EXTENSIONS: Record<string, MediaType> = {
  md: "text/markdown",
  markdown: "text/markdown",
  txt: "text/plain",
  csv: "text/csv",
};

// The file's type, or null if it's none we accept.
export function detectMediaType(bytes: Uint8Array, fileName: string): MediaType | null {
  for (const signature of SIGNATURES) {
    if (startsWith(bytes, signature.bytes)) {
      return signature.mediaType;
    }
  }
  const textType: MediaType | undefined = TEXT_EXTENSIONS[extensionOf(fileName)];
  if (textType !== undefined && isText(bytes)) {
    return textType;
  }
  return null;
}

export function isTextType(mediaType: MediaType): boolean {
  return mediaType.startsWith("text/");
}

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) {
    return false;
  }
  for (let index: number = 0; index < prefix.length; index += 1) {
    if (bytes[index] !== prefix[index]) {
      return false;
    }
  }
  return true;
}

// "Survey.final.MD" -> "md". No dot -> "".
function extensionOf(fileName: string): string {
  const dot: number = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) {
    return false;
  }
  try {
    // fatal: true makes the decoder throw on bytes that aren't valid UTF-8,
    // instead of quietly replacing them with "�".
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch (error: unknown) {
    return false;
  }
}
