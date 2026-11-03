# Decision log (product and project)

Append-only. Newest at the bottom. Technical decisions live in
`engineering/tech_specs/decisions.md`.

Format: date, decision, why, alternatives considered.

The 2026-10-17 entries were made before this log existed, and their reasons
weren't written down. Each "Why" marked *(inferred)* is Claude's reading. The
user should confirm or correct it.

---

### 2026-10-17: Single user, no login
- **Why (inferred):** the demo is due by 2026-12-31. Authentication adds scope
  without helping prove the core value.

### 2026-10-17: English UI by default, with pt-BR as an option. BRL only
- **Why (inferred):** the customer is in Brazil, and the code and docs are in
  English. Translation files from the first screen avoid a rewrite later.

### 2026-10-17: Actuals come in by manual monthly entry and CSV/Excel upload
- **Why (inferred):** it's close to how finance teams already handle actuals.
  A downloadable template keeps the upload format predictable.

### 2026-10-17: Demo data is fictional
- **Why:** it avoids exposing any real company's figures.

### 2026-11-03: Project documents restructured
- **Decision:** `CLAUDE.md` is the briefing. `definitions/` holds product
  thinking, `engineering/` holds tech specs, code and tests, and `learnings/`
  is the learning log.
- **Why:** it separates the always-loaded briefing from detail that grows over
  time.
- **Alternatives:** `mirdain_codebase/` as the engineering folder name.
  Rejected to keep folder names neutral (see the naming rule in `CLAUDE.md`).

### 2026-11-03: Ideation follows Dan Olsen's Product-Market Fit Pyramid
- **Why:** it forces a bottom-up order (customer, needs, value, features, UX)
  that matches the "customer first" working agreement.

### 2026-11-03: Tech specs follow an adapted version of AWS AI-DLC
- **Decision:** use AI-DLC's structure and file names as plain Markdown
  templates. Don't install the framework.
- **Why:** you learn the method without its tooling (skills, hooks, an
  engine), which would add a second learning curve on top of TypeScript.
- **Alternatives:** install `awslabs/aidlc-workflows`. You can revisit this
  after the demo.
