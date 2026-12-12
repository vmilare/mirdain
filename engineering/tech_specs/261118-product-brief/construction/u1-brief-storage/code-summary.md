# Code summary: U1 brief storage

Design notes folded in here, as in PRD 01's later units.

## What was built

- **Questions:** `BRIEF_QUESTIONS` lists customer, need, value, ask and change, in the screen's order. `QUESTION_PARTS` marks the first four core and the change optional, checked with `satisfies`.
- **Storage:** `brief_answers` (feature, question, text, date, who), only ever added. A new table, so no schema version change.
- **Service:** `getBrief` returns the newest answer per question with the older ones as history. `saveBriefAnswer` trims the text, refuses more than 2,000 characters, and adds nothing if the text didn't change. An empty text clears an answer, and the clearing stays in the history.
- **API:** `GET /api/features/:id/brief`; `PUT /api/features/:id/brief/:question` with `{ text }`, signed.

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR2 answers with history | `brief-service.ts`, `storage/brief.ts` | `brief-service.test.ts` (7), `app.test.ts` "the brief" |
| FR3 the ask stays words | No path from `brief_answers` to the model | Review |

## Decisions

- The bar isn't one of the text answers. It has its own rules and tables (U2), so the brief's "bar" is that, not a free-text note.
