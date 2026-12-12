# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/03-product-brief.md` (approved
  2026-11-12), with the approved mock's brief screen
  (`definitions/02-workplan/mock/case-lab-mock.html`).
- **Builds on:** the app structure (`../261118-app-structure/`): a feature
  owns one case, every change is signed by the user in `X-User-Id`, and a
  feature has an implementation status. Users are PM or Finance (decision
  log, 2026-11-18; the change to PRD 01's code is already made).

> **Revised 2026-11-18 (decision log, "The product team acts; Finance
> reads").** FR5 to FR7 changed after they were built: the Head of Product
> enters the company's bar; there are no exceptions and no approvals; the
> bar in force is the company's, else the PM's estimate, else the case's
> own target. When the model says the base case misses the bar, the brief
> asks for the PM's justification (a sixth answer, `justification`, with
> history), and "what's still missing" lists it until it's written. Roles
> are PM, Head of Product and Finance; the API refuses every change from
> Finance, and the screens hide editing controls from it. Where this file
> still says Finance approves, read the box.

## The idea in one paragraph

Today a feature is a name, a sentence and a case with default numbers.
This spec gives each feature a **brief**: the five core answers that make
the case start in Finance's terms (customer, need, value proposition, the
ask, the bar), the optional **change** (screens, in order, with captions)
and **research** (files), and, read-only, **what the company and the product
already know**. Every answer keeps its history. **The bar** comes from a
company goal that Finance sets; the PM can ask for an exception, which
counts only once Finance approves it. Claude reads the brief and its attachments through the
MCP server, and proposes **findings** (evidence with a page reference) and
**gaps** (what's missing, why it matters, how to fill it, including a request
for one more screen). Proposals wait in the feature's inbox until the PM
accepts them. The brief works without Claude.

## What exists today, and what changes

| Today | After this spec |
|---|---|
| A feature has a name and a description | A feature also has a brief: answers with history, screens and research files |
| The case's payback target is a number fixed when the case is created (`initiatives.target_payback_month`) | The bar is a company goal; a feature's case is judged against that goal, or against an approved exception |
| Files only enter through the Excel import, and aren't kept | Attachments are kept in the database and can be shown, downloaded and read by Claude |
| Claude proposes assumption values, evidence and insights | Claude can also read a brief and its attachments, and propose gaps |
| The feature page shows the journey steps and the case | The feature page opens on the brief, the first journey step |

## Functional requirements

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | R1 | **Registering a feature opens its brief.** PRD 01's "New feature" form stays as it is; after saving, the app lands on the feature's brief instead of the case | Manual check |
| FR2 | R3, R6 | **Core answers with history.** Five answers per feature: target customer, need, value proposition, the ask, the bar's note (see FR5). Each is short free text; rough is fine. Saving a changed answer adds a row (text, date, who); nothing is updated or deleted. The brief shows the newest; "History" shows the older ones with user and date. An answer can be empty | Storage and service tests; manual check: edit the need, see the old text with Ana's name and date |
| FR3 | R3 | **The ask stays words, not numbers.** The ask is one answer ("one squad, about six months, plus a security review"), with a hint listing team, time, budget and one-off costs. It doesn't change the case: costs become assumptions later, when the PM accepts values for them (tenet 1: numbers come from the model and its owned assumptions) | Review of the screen; no code path from the answer to the model |
| FR4 | R2 | **What we already know.** Read-only at the top of the brief: the company's name, the product's name and description, and the product's latest-month metrics from PRD 01 (new and churned users, NPS, revenue per user, LTV, CAC), each with its source chip. Before company setup, company figures show "standard template" | Manual check with Tarumã's digital account |
| FR5 | R10, R3 | **The bar.** A company goal: the payback bar in months, with who set it and when (append-only, like FR2). Only Finance sets it, on the Company page's Goals subtab (403 for a PM). The brief shows it read-only with "From company goals, set by {name}". With no company bar, the PM types their own number, labelled "my estimate" | Service tests; manual check as Carla and as Ana |
| FR6 | R10 | **An exception to the bar.** On the brief, any user requests an exception: a number of months and a reason. It waits for Finance; while it waits, the brief says so and the case is judged against the company bar. Finance approves or rejects it on the brief, with an optional note; who and when are recorded. A feature has at most one waiting request, and nobody approves their own. Nothing is overwritten | Service tests: a request alone doesn't change the bar; after Finance approves it does; a PM gets 403; the requester can't approve their own |
| FR7 | R10 | **The case uses the bar in force.** A feature's case is judged against, in order: an approved exception, else the company bar, else the PM's estimate, else today's `target_payback_month`. The service picks it; the model only receives a number. Cases without a feature (from `start_case`) keep their own target | Service tests for each of the four cases |
| FR8 | R4 | **The change: screens.** The PM adds screens (PNG or JPEG, up to 5 MB each), each with an optional caption, in order; they can reorder or remove one. Removing hides it from the brief but keeps the file and the record (history, tenet 2). Or they write a description instead. Empty, it shows "Not provided. The analyst will assume." | Service tests; manual check |
| FR9 | R4 | **Research files.** The PM attaches files, each with a title: PNG, JPEG, PDF, Markdown, TXT or CSV, up to 5 MB.  A PDF the analyst can't read is still kept and shown, and the brief says so. Same rules as FR8. Empty, it shows "Not provided. The analyst will assume." Skipping both the change and research still allows moving on | Manual check |
| FR10 | — | **Attachment storage.** Files are stored in the SQLite file (a BLOB with name, type, size, who, when), so the API and the MCP server see the same files and the demo file stays one file. Upload is a raw body, as the Excel import already does. Type checked by content, not only by name | Storage tests; an upload test with a wrong type |
| FR11 | R5, R9 | **Claude reads the brief.** New MCP tools: `get_brief` (answers, the bar in force, the known data, the list of attachments, open gaps) and `get_attachment` (an image is returned as an image, a text file as text, a PDF as an embedded PDF resource, so Claude can look at them). Both only read. **The PDF path is tried first**, with a real Claude: if it can't read it, `get_attachment` says so plainly for PDFs | MCP tests; a manual run in Claude Desktop with a PDF |
| FR12 | R5 | **Findings from research.** Claude proposes findings with the existing `propose_evidence` tool; the reference names the attachment and the page ("Survey, p. 14"). They show beside the research file as proposals, with Adopt and Dismiss. Adopted, a finding becomes evidence owned by the PM (as today) | MCP test; manual check with the demo survey |
| FR13 | R7, R9 | **Gaps.** A new proposal kind, `gap`: title, why it matters, how to fill it, and optionally a screen request (the step it can't see and the assumption it affects). New MCP tool `propose_gap`. A PM accepts a gap (it joins the list), dismisses it, or, for a screen request, answers "Not designed yet" (the gap closes and the brief notes the step is assumed) | Service and MCP tests |
| FR14 | R7 | **What's still missing.** One list: first the app's own checks (core answers still empty, no bar), then the accepted gaps in the order they were accepted. A gap closes when the PM marks it done; a screen request also closes when a new screen is attached after it. Closed gaps stay visible, struck through. Ranking by effect (R8) waits for PRD 04 | Service tests; manual check: Tarumã shows at least three gaps, retention evidence on top |
| FR15 | — | **The status stays manual.** Filling the brief doesn't move the feature's implementation status; people move it on the feature page, as in PRD 01 (founder, 2026-11-18) | — |
| FR16 | — | **Demo data.** `npm run demo` loads: Tarumã's payback bar of 12 months, set by Carla; the Pix feature at "idea" with an empty brief, so Ana fills it live; the survey, focus groups and data memo from `demo/research/` ready to attach; two fictional chatbot screens (drafting a Pix; confirming it), drawn for the demo; Ana and Rafael as PMs, Carla as Finance; and a fallback script that pre-loads the findings and gaps as proposals if Claude fails (PRD section 9) | Loader test; demo run |
| FR17 | — | **Both languages.** Every new label is in `en.json` and `pt-BR.json`, with the PRD's terms: brief = *briefing*, the ask = *o pedido*, the bar = *a régua*, what's missing = *o que falta*, the change = *a mudança*, screen = *tela*, not designed yet = *ainda não desenhada*, exception to the bar = *exceção à régua* | The translation test |

## Not in this spec

- **R8, gaps ranked by effect on the result:** needs the lever ranking of
  PRD 04; until then, the fixed order of FR14 (the PRD's own fallback).
- **Company goals beyond the payback bar** (main goal, budget cap,
  strategic goals): PRD 02. FR5's table is where they'll go.
- Reading Figma directly, video or audio, the brief for a new product (PRD
  08), Claude suggesting rewrites of the PM's own answers.

## Constraints from the tenets

- [x] **Only the model produces numbers (Tenet 1).** The brief is words.
      The only number in it is the bar, which the model receives as an
      input; the ask never feeds the model (FR3).
- [x] **Assumptions can be traced (Tenet 2).** Answers, the bar, exceptions
      and attachments are append-only and signed. Adopted findings keep
      their file and page.
- [x] **AI suggests, humans decide (Tenet 3).** Claude only reads the brief
      and proposes findings and gaps; nothing reaches the brief or the case
      until the PM accepts it. Our code makes no AI calls.
- [ ] Tenet 4 (frozen version): not touched.
- [x] **No floating-point money (Tenet 5).** No money in this spec; the
      bar is whole months.
- [x] **All UI text comes from translation files** (FR17).

## Questions

**For you (product decisions).** Answered 2026-11-18 (decision log):

1. **Who sets the bar and approves an exception?** Finance. The founder
   replaced administrator and member with two roles, **PM and Finance**,
   across the app; Finance also manages access. Built and tested the same
   day, before this spec's units.
2. **Which research files?** Images, PDF and text (PNG, JPEG, PDF,
   Markdown, TXT, CSV), with the PDF path tried first.
3. **Does the status move by itself?** No: it stays manual (FR15).

**Decided by Claude as engineering choices you can't see (working agreement
4); say so if you want any of them changed:**

- **Files go in SQLite, not in a folder.** One file to copy, to back up and
  to rebuild with `npm run demo`; both servers already open it. A few
  screens and PDFs of 5 MB at most are well within what SQLite handles.
- **The brief belongs to the feature**, not to its case: `feature_id` on
  every new table. The case stays untouched.
- **Findings reuse the existing evidence proposal**; only gaps are a new
  proposal kind. One inbox, one way of adopting.
- **No new libraries.** Uploads reuse `express.raw` (as the Excel import
  does); a file's type is checked from its first bytes, which teaches what
  a "magic number" is.
