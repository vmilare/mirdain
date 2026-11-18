# Code summary: U3 attachments

## What was built

- **Kinds and types:** screens (PNG, JPEG) and research (PNG, JPEG, PDF, Markdown, TXT, CSV), up to 5 MB.
- **Type check:** `detectMediaType` reads the file's first bytes (its magic number) for the binary types. For text, it uses the extension plus a check that the bytes really are UTF-8 text.
- **Storage:** `attachments` holds the file as a BLOB, with name, type, size, title or caption, position, and who and when. Hiding fills `hidden_on` and `hidden_by` once; the file stays.
- **Service:**
  - Add (an empty or oversized file and a wrong type are refused; a research file without a title is titled by its file name).
  - List (hidden ones included, so the screen can show them apart).
  - Read the bytes.
  - Caption.
  - Move up or down: swaps with the visible neighbour of the same kind, inside a transaction.
  - Hide.
- **API:**
  - `POST /api/features/:id/attachments?kind=&fileName=&title=` (raw body, signed).
  - `GET /api/features/:id/attachments`.
  - `GET /api/attachments/:id/file`, served `inline`, with the type and a UTF-8 file name.
  - `PATCH /api/attachments/:id`, `POST .../move`, `POST .../hide`.
  - A body over the limit answers 413, "The file is larger than 5 MB", instead of 500.

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR8 screens in order, captions, hide | `attachment-service.ts` | `attachment-service.test.ts` (8) |
| FR9 research files | same | same |
| FR10 storage, type checked by content | `storage/attachments.ts`, `io/file-type.ts` | `file-type.test.ts` (5), `app.test.ts` "attachments" (2) |

## Decisions

- **Captions change in place, without history.** Unlike answers, a caption isn't something the case depends on. Hiding keeps the file, as the spec asks.
