# Code summary: U7 what's still missing

## What was built

- **The list is derived, never stored.** `getMissing` builds it each time:
  - first the app's checks: empty core answers in the brief's order, then "the bar" if only the case's default is in force;
  - then the accepted gaps, by acceptance date and then id.
- **Closings:**
  - `gap_closures` holds one row per gap with its reason: `done`, `screen-attached` or `not-designed`;
  - a closed gap stays on the list, struck through;
  - attaching a screen closes every open screen request;
  - "Not designed yet" works on a request still in the inbox (accepts it first, signed) and adds an "assumed step" note.
- **API:** `GET /api/features/:id/missing`; `POST .../gaps/:suggestionId/done` and `.../not-designed`.
- **MCP:** `get_brief` now carries `stillMissing` (open items, and steps not designed yet).
- **Screen:** `MissingSection` sits at the end of the brief:
  - proposed gaps are dashed, with "Add to the list", "Not designed yet" and "Dismiss";
  - then the numbered list, with "Attach the screen", "Not designed yet" and "Mark as done".
- **Refresh:** the brief now shares one refresh counter, so a change in one section shows in all.

## Checked

- `missing-service.test.ts` (9).
- In the running app with the fallback: three accepted gaps, retention evidence first among them, after the four unanswered checks. Attaching the second screen closed the confirmation request (`screen-attached`).

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR13 gaps: accept, dismiss, not designed yet | `missing-service.ts`, `MissingSection.tsx` | 9 service tests |
| FR14 the list, its order, closing | same, `gap-closures.ts` | same; `brief-tools.test.ts` (stillMissing) |
