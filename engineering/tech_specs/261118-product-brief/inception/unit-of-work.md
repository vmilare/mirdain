# Units of work

AI-DLC stage 2.7: Units Generation.

One new TypeScript or web concept per unit, not repeated from earlier
learning logs (checked against the logs of 10-19 to 11-18: `Buffer` and
`Uint8Array`, uploading files, middleware, discriminated unions and `Record`
are already covered).

## Units

| Unit | Kind | What it does | Stories | New concept |
|---|---|---|---|---|
| **U1 brief storage** | library | The five core questions as one list; `brief_answers` (append-only, signed); reading the newest answer per question with its history; the change's description; the service and API to save and read a brief (FR2, FR3) | S3 | `satisfies`: checking a constant's shape without losing its exact type |
| **U2 the bar** | library | `company_bar` (append-only, Finance only), `bar_exceptions` (request, then approve or reject, Finance only, never your own); the bar in force for a feature, and the case run using it; cases without a feature keep their own target (FR5 to FR7) | S4, S5 | Assertion functions: `asserts user is ...` lets a check narrow a type |
| **U3 attachments** | library | `attachments` table with the file as a BLOB, kind (screen or research), title or caption, order, hidden flag, signed; type checked from the first bytes; upload, list, download, reorder and hide in the API (FR8 to FR10) | S6, S7 | Magic numbers: telling a file's type from its first bytes |
| **U4 Claude reads the brief** | library | **First, the PDF test with a real Claude.** Then `get_brief`, `get_attachment` (image, text or PDF content) and `propose_gap` in the MCP server; the `gap` proposal kind with an optional screen request; evidence proposals naming the attachment and page (FR11 to FR13) | S7, S9 | Base64: how bytes travel inside JSON |
| **U5 the brief screen** | ui | The feature page opens on the brief: what we already know, the core answers with save and history, the bar with its source, the exception request and Finance's decision; Company › Goals for Carla's bar (FR1 to FR7 on screen) | S1 to S5 | `<details>` and `<summary>`: the browser's own open-and-close, for history |
| **U6 the change and research** | ui | Upload buttons, screens in order with captions, move up and down, hide; research files; findings under each file with Adopt and Dismiss (FR8, FR9, FR12 on screen) | S6, S7 | `useRef`: reaching a DOM element (the hidden file input) from React |
| **U7 what's still missing** | library + ui | The list: the app's own checks first, then accepted gaps in order; accept, dismiss, mark done; a screen request closes on a new screen or on "Not designed yet", which adds the assumed-step note (FR13, FR14) | S8, S9 | Derived values: computing the list from stored facts instead of storing it |
| **U8 demo data and fallback** | library | Carla's 12-month bar; the Pix feature with an empty brief; the two chatbot screens (drawn as HTML, captured as PNG with headless Chrome, committed under `demo/screens/`); `npm run demo -- --fallback` pre-loads the survey's findings and the four gaps as proposals (FR16) | S10 | `process.argv`: reading a command's arguments |

## Dependencies

```
U1 brief storage  ->  U2 the bar  ->  U5 the brief screen
U3 attachments    ->  U4 Claude reads the brief  ->  U6 change and research  ->  U7 what's missing  ->  U8 demo data
```

U1 to U4 change no screen; all existing tests pass after each. U4 opens
with the PDF test because it decides what the brief promises about PDFs.
U5 is the line that matters for the click-through: once it works, Ana can
fill a brief. U7 is a should (R7) and the first to cut; R9's screen request
lives inside it and goes with it.
