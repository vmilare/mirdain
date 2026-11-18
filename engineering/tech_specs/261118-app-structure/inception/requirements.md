# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/01-app-structure.md`, read with its
  revision box of 2026-11-17 (the box wins where it and the older sections
  disagree). Decisions: decision log 2026-11-17 (Company, Products and
  Features; an administrator; implementation from idea to financial
  approval) and `../../decisions.md` 2026-11-12 (users in SQLite, sign-in by
  name).

## The idea in one paragraph

Today the app has one kind of thing, a **case** (`initiatives` table), and
the signed-in person is whatever name is typed in the sidebar. This spec
puts the case inside the structure the founder set: **one company**, its
**products**, and the **features** proposed for each product. Each feature
owns one case. **Users** become rows in the database, one of them the
**administrator**, and the API signs every change with the user chosen at
sign-in instead of trusting a typed name. Every product and feature shows
its **implementation status**, from idea to the CFO's approval. Each
product shows a few **metrics**, computed by the model from monthly inputs.

## What exists today, and what changes

| Today | After this spec |
|---|---|
| `initiatives` is the only top-level table | `company`, `products`, `features` and `users` tables. A feature points to its case (`features.initiative_id`); the `initiatives` table doesn't change |
| The sidebar lists cases; a typed name signs changes | The sidebar has Company and Products, with each product's features under it; you pick your name from the users list to sign in |
| Request bodies carry `changedBy`, `addedBy`, `proposedBy`, `?by=` | Every request carries the user's id in a header; the API looks up the name and writes it |
| `/app` shows one screen | `/app/company`, `/app/products/:id` and `/app/features/:id`, with back and forward working |

## Functional requirements

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | Box, R3, R4 | **Storage.** One `company` row (name, legal type, created on). `products`: id, name, description, kind (`existing` or `hypothetical`; PRD 08 creates the second kind), created on and by. `features`: id, product, its case (`initiative_id`, unique), name, description, created on and by. Names are trimmed and can't be empty | Storage unit tests on an in-memory database |
| FR2 | R15 | **Users.** `users`: id, name, role (`administrator` or `member`), added on and by, removed on and by. Removing a user only fills `removed_on`; the row stays, so their past changes keep their name. Two current users can't share a name | Storage unit tests |
| FR3 | — | **Schema version.** The database records its schema version (`PRAGMA user_version`). Opening a file from before this spec stops with a message saying to run `npm run demo`, instead of failing later with a missing table | Unit test with an old-version file |
| FR4 | R1 | **Sign-in.** `/app` opens on a list of current users. Picking one signs in (the id is kept in the browser); "Sign out" returns to the list. No page opens without a signed-in user. If the saved user was removed, the app returns to the list | Manual check; a unit test for the saved-user helper |
| FR5 | R8 | **Every change is signed.** Every API request sends the signed-in user's id in an `X-User-Id` header. The API answers 401 if it is missing, unknown or removed, and writes that user's name into `changed_by`, `added_by`, `recorded_by`, `decided_by` and the import's author. The `changedBy`, `addedBy` and `by` fields leave the requests | API tests: a change made as Ana shows "Ana Souza" in its history; a request without the header gets 401 |
| FR6 | R15 | **Access management.** Only the administrator adds and removes users (403 for anyone else). There is always at least one current administrator: removing the last one is refused. Members see the list without the add and remove buttons | Service and API tests; manual check as Carla and as Ana |
| FR7 | R2, R9 | **The shell.** The sidebar shows Company, then Products with each product's features under it, then name, language, theme and Sign out at the bottom. Every area is one click from anywhere. Paths: `/app/company`, `/app/products/:id`, `/app/features/:id`; the browser's back and forward buttons work. The look stays the approved mock's | Manual check against the mock |
| FR8 | R3 | **Products.** The Products area lists existing products. A user adds a product (name, description), renames it and opens it. Hypothetical products get their own list once PRD 08 creates them | API tests; manual check |
| FR9 | R4 | **Add a feature.** On a product, a user adds a feature (name, description). The feature and its case are created in one transaction: the case uses the standard retention tree and today's defaults. The app lands on the feature's page, which shows the journey steps (brief, lever map, ideation, pitch) above today's case tabs | Service test (both rows or neither); manual check |
| FR10 | R6 | **Company page.** The company's name and details, the users (FR6), and the financial sections PRD 02 will fill (statements, cash burn and runway, pro forma, goals, import and export), each as an empty state that says it comes with company setup | Manual check |
| FR11 | R16 | **Implementation status.** Steps, in order: idea → brief → lever map → ideation → pitch → approved by the CFO. Each move is a new row (step, date, who), never an update, so the history stays. The current step is the newest row. On a feature's page a user moves it to the next or previous step. A new feature starts at "idea". The product page shows each feature's step and the date it got there. Later PRDs move the step on their own when their part is done | Service tests; manual check: the Pix feature shows its step and date |
| FR12 | R5 (box) | **Product metrics, inputs.** Per product and month: active users at month end, new users, churned users, revenue, cost to serve, acquisition spend and NPS. Stored as text, with source, who entered them and when; a new value is a new row | Storage tests |
| FR13 | R5 (box), R11 | **Product metrics, computed.** Pure model functions, with hand-worked unit tests: revenue per active user, monthly retention, contribution margin per active user, predicted LTV (the PRD's formula: margin × retention^t ÷ (1 + d)^t over H months; standard d = 1.2% a month and H = 36 until PRD 02 lets Finance sign their own) and CAC (spend ÷ new users) | `npm test` |
| FR14 | R5 (box) | **Product page.** For the latest month: new users, churned users and NPS as entered (with their source), and revenue per user, LTV and CAC as computed (each card shows its formula and inputs). Below them, the product's features with their status | Manual check with Tarumã's figures |
| FR15 | — | **Claude finds its way.** A new MCP tool, `list_portfolio`, returns the company, its products and each product's features with their case id and current step. The existing tools don't change | MCP test |
| FR16 | — | **Demo data.** `npm run demo` loads Tarumã with three users: Carla Mendes (FP&A, administrator), Ana Souza (PM) and Rafael Costa (Head of Product). Two products, Digital account and Partner credit, each with 12 fictional months of metric inputs. The feature "Pix through the chatbot" on Digital account owns today's case, at step "brief" | Loader test; `npm run demo` |
| FR17 | R7 | **Both languages.** Every new label is in `en.json` and `pt-BR.json`. Terms: Company = *Empresa*, Products = *Produtos*, Features = *Funcionalidades*, Implementation = *Implementação*, administrator = *administrador(a)*, Sign out = *Sair* | The translation test (same keys in both files) |

## Not in this spec

- **Feature goals** in marketing and operating metrics: the founder's draft
  is still open (open decisions, "Feature management"). Extras list.
- **Creating hypothetical products and their case:** PRD 08. The `kind`
  column is ready for it.
- **The company's financials** (statements by product, runway, pro forma,
  goals, import and export): PRD 02. This spec only gives them their place.
- From the older sections of PRD 01, all first in the cut order: the
  platforms a feature uses (R14), filters (R13), the cohort chart (R12),
  the KPI map from the signed profile (R10), the unit-economics cards of
  11-04 (margin, LTV/CAC, payback), current projects.
- Passwords (last, only if time allows), moving a feature to another
  product, a CFO login.

## Constraints from the tenets

- [x] **Model code is pure, with unit tests (Tenet 1).** The metric
      functions (FR13) live in `src/model/metrics.ts`: no storage, no date,
      `Decimal` in and out. The screen only shows what they return.
- [x] **Assumptions can be traced (Tenet 2).** Status moves and metric
      inputs are append-only and signed. Changes are signed by a real user
      (FR5), not a typed name.
- [x] **AI output never goes into the model directly (Tenet 3).** The new
      MCP tool only reads. Suggestions still go to the inbox.
- [ ] Tenet 4 (frozen version): not touched.
- [x] **No floating-point money (Tenet 5).** Metric inputs are TEXT,
      computed with `Decimal`, rounded only when shown.
- [x] **All UI text comes from translation files** (FR17); numbers and dates
      follow the language.

## Questions

**For you (product decisions).** Answered 2026-11-18: the founder approved
all three proposals as written (decision log, 2026-11-18).

1. **Which product metrics, and where NPS comes from.** Proposed: the
   revision box's six (new users, churned users, NPS, revenue per user, LTV,
   CAC) from the monthly inputs in FR12. NPS is typed in with a source until
   PRD 02 reads it from the operating figures. The 11-04 unit-economics
   cards stay in Extras. LTV needs the margin, so cost to serve is an input
   too.
2. **Who moves the status, and who records the CFO's approval.** Proposed:
   any signed-in user moves a feature's step, with their name on it. There
   are no roles besides administrator, so "approved by the CFO" is
   recorded by whoever enters it (Carla, in the demo). PRD 06 will set it
   from the pitch.
3. **Feature goals stay out of this spec** until your draft is finished.

**Decided by Claude as engineering choices you can't see (working agreement
4); say so if you want any of them changed:**

- **A feature points to its case** (`features.initiative_id`), so the
  `initiatives` table and every tool that uses it stay as they are.
- **No migrations.** The demo database is rebuilt by `npm run demo`, so a
  schema version check (FR3) is enough until there's real data to keep.
- **The user travels in a header**, `X-User-Id`. It's no safer than today's
  typed name (anyone can send any id), as the 11-12 ADR says. What it adds
  is that only real users can sign, and only the administrator manages
  access. Passwords would put a session behind the same header.
- **An assumption's owner stays free text.** The owner can be someone
  without a login (the data team, a partner). Who *changed* it is always
  the signed user.
- **A small router of our own, not React Router.** Three paths don't need
  a library, and writing it teaches the browser's History API that every
  router is built on. If the paths grow past five or six, we switch to
  React Router.
