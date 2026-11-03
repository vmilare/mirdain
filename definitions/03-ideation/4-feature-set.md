# 4. Feature set

Pyramid layer 4 (solution space). Candidate features, each tied to a need from
`2-underserved-needs.md`. A feature with no need behind it doesn't belong here.

**Kano types:** *must-have* (missing means unacceptable, present goes
unnoticed), *performance* (more is better), *delighter* (unexpected, creates
enthusiasm).

| ID | Feature | Need | Kano | Customer reason | Demo by 2026-12-10? |
|---|---|---|---|---|---|
| F1 | Initiative P&L builder with guided lines (incl. revenue taxes, payroll charges) | N3 | Must-have | "I don't forget lines the CFO will ask about." | Yes |
| F2 | Assumption ledger: value, unit, source, owner, confidence, history | N2 | Performance | "I can answer 'where does this 3% come from?'" | Yes |
| F3 | Scenarios: pessimistic, base, optimistic | N4 | Must-have | "I can show what has to be true." | Yes |
| F4 | Freeze the approved version | N5 | Must-have | "The promise can't be quietly edited later." | Built; in the demo only as an optional stamp in the pitch (PRD 06) |
| F5 | Monthly actuals entry and comparison with the frozen version | N5 | Performance | "I can show it delivered, or learn why it didn't." | Built; **not in the 2026-12-10 demo** (decided 2026-11-03) |
| F6 | Staged funding: checkpoints that unlock the next tranche | N7 | Delighter | "The CFO can say yes to a small first step." | Light version |
| F7 | Evidence behind each assumption: short guided questions (which customer, which need, what evidence) that ground the business case | N1, N2, N8 | Performance | "Every pillar of my case is grounded, and I can show it." | **Yes, light version** (decided 2026-10-19) |
| F8 | Portfolio view: compare a team's initiatives | N6 | Performance | (Head of Product) "I prioritize with one standard." | Maybe one screen |
| F9 | CFO-ready case summary (one page). *Absorbed into F25 on 2026-11-03* | N2 | Performance | "I walk into the meeting with something clean." | See F25 |
| F10 | AI challenges weak assumptions and anticipates the CFO's questions. Runs in Claude (skill + MCP); outputs arrive as suggestions (F21) | N1, N2 | Delighter | "Someone stress-tests my case before the CFO does." | **Yes** (decided 2026-10-29) |
| F11 | CSV/Excel upload of actuals | N5 | Performance | "I don't type every month by hand." | Merged into F16 (2026-10-29) |
| F12 | MCP server: build and query the case from the PM's own AI assistant. Numbers still come from the model, and write tools only propose (decided 2026-10-21) | N1–N4 (a second channel, not a new need) | Delighter? (untested) | "I work in the assistant I already use, and the numbers still hold up with the CFO." | **Yes**, with a Claude skill (decided 2026-10-29) |
| F13 | Baseline for an existing product: current metrics ("do nothing"), which may trend down if competitors move, and the initiative's *incremental* impact on top of them (decided 2026-10-29) | N3 | Must-have | "I show what my change adds to the product we already have, not a made-up total." | Yes |
| F14 | Constraints and goals: budget cap, payback target, timeline, the manager's goals. The model checks the case against them and shows what has to be true to reach them | N4, N7 | Performance | "I know before the meeting whether my case meets the bar the CFO will set." | **Break-even only** (key moment of the Pix demo) |
| F15 | Risk map: sensitivity of the result to each assumption, ranked | N2, N4 | Performance | "I know which assumption the CFO will attack first, and I've backed it up." | If time |
| F16 | Excel export of the case; Excel import of baseline and actuals from a template. No live sync (decided 2026-10-29) | N3, N5 | Performance | "The CFO opens my case in the tool they trust, and I don't retype numbers." | Yes |
| F17 | Structured estimates: market size and growth as chains of drivers, each link an assumption with evidence. Later, AI searches for data and proposes values (decided 2026-10-29) | N1, N2 | Performance | "My market size isn't one magic number; I can defend every step." | Yes (structure); AI data search through F18 |
| F18 | Market and competitor scan: Claude searches who already does this and what rules apply, with cited sources. Results become evidence, never numbers | N1 | Performance | "I know who already did this before the CFO tells me." | Yes |
| F19 | Initiative types and driver templates (defensive/retention, monetization, cost reduction). AI proposes the type; the template is deterministic | N3 | Must-have | "I start from the right P&L shape for this kind of bet, not a blank sheet." | Yes (retention template only) |
| F20 | Risk register: non-financial risks (fraud, regulation, operational), proposed by AI, each with a human owner and a mitigation | N2 | Performance | "I've already thought about what can go wrong." | Light |
| F22 | Research library: upload market research and focus-group reports the company contracted. Claude reads them and proposes findings as evidence linked to assumptions, with page references. The tool flags where internal data and the market research disagree (decided 2026-10-29) | N1, N2 | Performance | "The research we paid for actually reaches the numbers, and I can show the market agrees with our own data." | Yes, light (one survey, one focus-group report) |
| F23 | Lever map: the value levers of the domain, market and company, each with value, range, source, owner and confidence, ranked by how much they change the company's result; the levers the feature moves are highlighted (revised 2026-11-03, PRD 04) | N2, N4 | Performance | "I know which numbers create value here before I argue for my feature." | **Yes** (PRD 04) |
| F24 | Pins and flags: AI challenges and proposed ranges appear on the lever they concern (still accepted in F21); the PM can flag a lever as wrong with a note, and Claude reads open flags through MCP and answers with new suggestions (added 2026-11-03) | N1, N2 | Delighter | "I correct the AI by pointing at the number, not by writing another prompt." | To decide; pins yes, flags if time |
| F25 | Case story in three formats from one source: a self-contained case page (HTML), a deck, and an extended Excel workbook. Same seven beats, same numbers, stamped with version, date and owner. Absorbs F9 (added 2026-11-03) | N2, N3 | Performance | "The CFO, FP&A and the tech lead each get the case in the form they read, and none of them sees a different number." | To decide; recommended **case page only** for the demo |
| F26 | Brief: a short intake shaped by Olsen's pyramid. Core (company, customer, need, value proposition, the ask, the bar) is required; the change and research are optional at any point (vision 2026-11-03) | N1, N3, N8 | Must-have | "I start with what I know, in a few minutes, and the app does the rest." | **Yes** (`demo-plan.md`) |
| F27 | Analyst briefs: visual, sourced cards from Claude (market scan, benchmark range, challenge, question, conflict, next step), each showing its effect on payback. Replaces the inbox's text cards (vision 2026-11-03) | N1, N2 | Delighter | "It brings me what I'd spend a week researching, and I see what it does to my numbers." | **Yes** (`demo-plan.md`) |
| F28 | Company setup: registration, financial goals, and an agent that reads the company's Excel model and writes a reconciled company profile (vision 2026-11-03) | N3 | Delighter | (Finance) "Cases arrive in our own structure and logic." | **Yes, full** (PRD 02, decided 2026-11-03) |
| F29 | App structure: login, My Products (products with KPIs and their features), My Company (info, projects, current P&L), My Settings (2026-11-03) | N2, N6 | Must-have | "Every bet on our products, and every number, in one place with a name on it." | **Yes** (PRD 01) |
| F21 | Suggestion inbox: every AI output lands here, and the PM accepts it (becoming its owner, source "AI suggestion") or rejects it. Core principle 3 | N2 | Must-have | "Nothing enters my case without my say." | Yes |

## F7 in detail: grounding the assumptions

The business case stays the core of the product. Discovery is a **light layer
that feeds it**, not a separate workflow. Each important assumption answers
three short questions:

1. **Which customer** is this about? (e.g., active customers who use the
   in-app chatbot)
2. **Which need or behavior** does it depend on? (e.g., sending a Pix
   without hunting through menus)
3. **What evidence** supports the value?

Evidence types, from weakest to strongest (the same ranking as the discovery
rules):

| Evidence type | Example | Suggested confidence |
|---|---|---|
| Our guess | "I think 30% of chatbot users will try it." | Low |
| Market benchmark or desk research | Three large banks already offer Pix through an AI assistant | Low–medium |
| Expert opinion | A payments fraud specialist's estimate of the loss rate | Low–medium |
| Contracted market research (survey, focus groups) | A survey of account holders: share who would send a Pix by chat | Medium (what people say, not what they do; focus groups are small) |
| Customer statements (interviews) | 8 of 10 customers said they'd rather type "send R$50 to João" | Medium |
| Customer behavior (test, pilot, MVP) | 12 of 40 employees opted in during a pilot | High |
| Internal historical data | Share of chatbot messages that already ask for a Pix | High |

**Internal data shows what happened, not always why.** Comparing users of a
feature with non-users can overstate its effect, because engaged customers
do both. Only a controlled test (with a control group) shows cause. When an
assumption about an *effect* rests on observational data, the AI challenge
(F10) flags it.

**Humans decide** (core principle 3). The tool *suggests* a confidence level
from the evidence, the owner *sets* it, and the tool flags a mismatch, e.g.
"high confidence, but the only evidence is a guess." That warning is what a
CFO would otherwise point out in the meeting.

## Scope check

Ten weeks, while learning TypeScript. F1 to F5 are the core loop: build →
defend → freeze → compare. They come first. Everything else gets added only
when the core works.

**Update 2026-10-29 (nine weeks left):** with existing products as the main
focus, F13 (baseline) joins the core loop, because without it the case can't
show incremental impact. F16 (Excel) and F17 (driver structure) are also
marked for the demo. That adds a lot to the plan. If time runs short, cut F16
import first and enter the baseline by hand.

**Update 2026-10-29 (question-first, AI in Claude):** the demo list is now
long. What lightens it is that F10, F18 and F20 live mostly in the Claude
skill (written instructions, not app code). The code we write is the model
(F1–F5, F13, F14 break-even, F19 retention template), the MCP server (F12),
the suggestion inbox (F21) and the web app. **Cut order if late:** F16
import → F20 → F15 → F9 → F8.

**Update 2026-11-03 (levers and the case story):** the founder's vision
(`definitions/01-problem-statement/product-vision.md`) adds F23-F25. The
model already computes everything they show, so the work is in the web app
and the export. **Recommended for the demo:** F23 (lever map) and the case
page from F25. The deck and a formula-based Excel wait for CFO interviews.
**Cut order if late** becomes: F25 deck → F24 flags → F16 import → F20 →
F25 case page → F8.
