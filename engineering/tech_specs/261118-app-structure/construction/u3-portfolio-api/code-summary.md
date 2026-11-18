# Code summary: U3 portfolio API, MCP and demo data

AI-DLC stage 3.5. Written 2026-11-18. As in the engine spec's later units,
the design notes are folded into this summary.

## Design notes

- **A feature and its case are created in one transaction** (FR9), with
  one readable id free in both tables ("Pix through the chatbot" →
  `pix-through-the-chatbot`). The case starts with today's Tarumã settings
  (`DEFAULT_CASE_SETTINGS`: 36 months, launch month 4, payback by 24).
- **The case's question comes from the request.** The screen (U5) proposes
  one from the translation files, so no English is stored by our code.
- **Readable ids live in one helper**, `service/ids.ts`, used for users,
  products and features.
- **The demo's figures live in a data file** (`demo/taruma-portfolio.ts`),
  apart from the loading code, and are consistent month to month.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/service/ids.ts` | `readableId`, `slugOf` |
| `engineering/codebase/src/service/portfolio-service.ts` | `getPortfolio`, `getProduct`, `addProduct`, `renameProduct`, `addFeature`, `getFeature` |
| `engineering/codebase/src/api/requests.ts`, `app.ts` | `GET /api/portfolio`; `POST`, `GET`, `PATCH /api/products/:id`; `POST /api/products/:id/features`; `GET /api/features/:id` |
| `engineering/codebase/src/mcp/server.ts` | `list_portfolio` |
| `engineering/codebase/skill/initiative-case/SKILL.md` | Step 1 starts with `list_portfolio` |
| `engineering/codebase/demo/taruma-portfolio.ts`, `load-demo.ts` | Tarumã, Carla (administrator), Ana and Rafael; Digital account and Partner credit with 12 months of figures; the Pix feature owning today's case |
| Tests | `portfolio-service.test.ts` (11), `app.test.ts` (+3), `server.test.ts` (+1), `load-demo.test.ts` (+4) |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR8 (products) | `addProduct`, `renameProduct`, routes | `portfolio-service.test.ts`, `app.test.ts` |
| FR9 (feature with its case, atomically) | `addFeature` | "creates neither when the feature can't be saved" |
| FR15 (`list_portfolio`) | `server.ts` | `server.test.ts` |
| FR16 (demo data) | `load-demo.ts`, `taruma-portfolio.ts` | `load-demo.test.ts` |

## Results

261 tests pass (18 new); typecheck clean; `npm run demo` loads it all.

## Deviations from the plan

- Case changes in the demo are now signed "Ana Souza", the user's name.
  Owners keep their role labels ("Ana Souza (PM)", "Bruno Lima (Data)").
- `start_case` (MCP) still creates a case with no feature, for a PM who
  starts in Claude. Such a case doesn't appear in the sidebar; the skill
  now asks the PM to add the feature in the web app first.
