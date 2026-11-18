# Code summary: U4 Claude reads the brief

## What was built

- **`get_brief`:** the feature and its product, the five answers (part, text, who), the bar in force with its source (plus the company bar and any waiting exception), the product's latest metrics, and the visible attachments with their ids.
- **`get_attachment`:** a heading line, then the file:
  - an image as MCP image content;
  - text as text;
  - a PDF as an embedded resource (`blob`).

  Binary files travel in base64.
- **`propose_gap`:** a new `gap` proposal with title, why and how, and an optional screen request: the step it can't see and the assumption key it would change. A half request is refused. Accepting a gap copies nothing into the case; U7 lists accepted gaps.
- **Findings:** `propose_evidence` now asks Claude to cite an attached file's title and page.
- **`run_case`** now reports `paybackBarMonth`, the bar the case was judged against.
- **Refactor:** `respond.ts` and `proposals.ts` were moved out of `server.ts`, so both tool files share them.
- **Screen:** the inbox card shows a gap (why, how, and the screen request).

## The PDF test (tech spec FR11)

- **2026-11-18:** the founder connected Claude Desktop to the server (`cases`, Node 26.8.1, `demo.sqlite`) and asked for attachment 1, a two-page test PDF with the word LANTERN-47 on page 2 only. **Result: passed.** Claude Desktop read the PDF and answered as expected (the founder's confirmation). PDFs are fully supported: the brief doesn't need a "can't read" note, and no PDF library is needed.

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR11 Claude reads the brief and its files | `mcp/brief-tools.ts` | `brief-tools.test.ts`: get_brief, get_attachment (image, text, PDF, unknown) |
| FR12 findings cite file and page | `propose_evidence` description | Review; manual run |
| FR13 gaps and screen requests | `propose_gap`, `GapProposal` | `brief-tools.test.ts`: propose_gap (3) |
