# PRD 06: Product pitch

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R2 (must, build):** the case page exports as a standalone HTML file,
>   with its charts and fonts inside, that opens in any browser. Printing to
>   PDF stays.
> - **R3 (build):** the dashboard is the case page's first screen and the
>   PowerPoint's first slide. Its layout is being drawn with the founder:
>   [wireframe](https://claude.ai/artifact/Hwee2hkd68nxcJmTmt4TLj).
> - **R4 (must, build):** the company-lines sheet becomes monthly, 36 months
>   per scenario, with yearly totals beside it. Each derived line carries
>   its formula and inputs as text.
> - **R7 (build):** a section for the tech team, from what value sizing and
>   the brief already hold: costs and technical risks, each with an owner.
> - **R11 (new, build): PowerPoint export.** A button on the case page makes
>   a .pptx in the same order as the page, each slide stamped with the
>   version and the date it was pulled from the page. This replaces "not in
>   this PRD: a slide deck file", and the storyline's order gives way to the
>   wireframe's.
> - **R12 (new, build): Finance's decision.** Finance records approved, or
>   not approved with a note, on the frozen version, with name and date. The
>   stamp shows on every output, and it's the journey's last step.
> - **The case page's layout (founder, 2026-12-11, with the wireframe):** the
>   dashboard is one slide; then the ask, do nothing, how the bet pays,
>   what has to be true, how sure we are, what we considered, and the
>   deal, where the meeting ends. The tech section (R7) is an appendix
>   after the deal. The PM presents and the Head of Product co-signs the
>   deal with a short note (new). Finance's decision (R12) is also
>   stamped on the dashboard slide.
> - **R8:** freezing also checks the journey step on the server.
> - **R10:** the bar and its justification give way to the company's goals
>   and the PM's review (2026-12-04).
> - **Open questions answered:** the dashboard is part of the case page; the
>   page uses Mírdain's look, with no company logo; the workbook holds
>   values, not live formulas, with each derived line's formula as text.

> **Built ahead of review (2026-12-02; founder: "build everything you can,
> I will revise afterwards").** The case page with the seven beats from what
> value sizing decided (goals, targets, the first take's evidence and
> justifications, costs, scenarios, break-even), printable to PDF (R1, R2);
> the Excel workbook: summary with its stamp, monthly P&L per scenario,
> assumptions with justifications and owners, evidence (R4); every output
> stamped live or frozen (R5); freezing a version for approval, which later
> changes don't touch (R8) and which finishes the step; value per scenario
> (R9, as in value sizing); the brief's risks (R10, partly). Not built: the
> dashboard (R3), the tech section (R7), the company's own P&L lines (R4
> uses the standard template until company setup), a standalone HTML file
> (R2: printing to PDF instead).

- **Status:** built ahead of review (2026-12-02); reviewed by the founder on 2026-12-11 (box at the top)
- **Feature:** F25, F16 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N3 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 4 defend
- **Demo plan:** stage 6 in `../02-workplan/demo-plan.md`
- **Mock:** pending (week 1 clickable mock)
- **Last updated:** 2026-11-12

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | The PM preparing the approval meeting, and the CFO, FP&A and tech lead who receive the case. The trigger: the meeting is booked. |
| What is their problem or opportunity? | "Help me defend where each number comes from" (N2), "show me how my initiative becomes P&L lines, correctly" (N3). Today the PM rebuilds the work as slides and a spreadsheet, the numbers drift between them, and Finance has to fit the case into its own model by hand. |
| What is the most important benefit? | **The case leaves the app as one story, with the same numbers in every format, ready to drop into the company's own model.** |
| How do we know what they need? | **Guess.** The founder's diagram (2026-11-03) and the decision that CFOs and FP&A work in Excel (decision log, 2026-10-29). `untested`. Test: ask CFOs in what format the last case they approved arrived, and what they did with it. |
| What does the experience look like? | 1. When the case is ready, the PM opens the pitch. 2. The app builds a case page: the seven beats of the story with charts. 3. A dashboard sums the case up on one screen for the meeting. 4. An Excel sheet gives the feature's P&L in the company's own lines, ready for FP&A to add to their model. 5. Each output is stamped with its version, date and owner. |

## 2. Press release

*Figures come from the current Tarumã demo data, computed by the model.
Recheck them once the demo data and the company profile change.*

**Headline:** Mírdain turns a product case into a pitch Finance can drop into its own model.

**Subheading:** For PMs and finance teams at Brazilian scale-ups: one story,
the same numbers, as a page, a dashboard and an Excel sheet in the
company's own lines.

**São Paulo, 2026-12-10.** Mírdain's product pitch turns a finished case
into what the approval meeting needs: a case page with the full story, a
one-screen dashboard, and an Excel sheet built in the company's own P&L
lines. Every format shows the same numbers, stamped with the version they
come from.

**The problem.** The night before the CFO meeting, PMs copy numbers into
slides and a spreadsheet. The two drift apart, the CFO spots the difference,
and FP&A still has to rebuild the case to fit the company's budget.

**The solution.** Mírdain writes the story from the case itself: the ask,
the "do nothing" baseline, how the bet pays, what has to be true, how sure
we are, what was considered and the deal. For Finance, it exports the
feature's P&L in the company's own lines, so it slots next to their model.

**Quote from us.** "The pitch shouldn't be a second piece of work. It's the
same case, told for the person reading it." (imagined), founder.

**How it works.** In Tarumã's case, the page opens with the ask and the
answer to the CFO's first question: the base scenario pays back in month 16,
and a retention gain of 0.638 points is enough to pay back by month 24. The
dashboard shows it in one screen, and FP&A downloads the sheet.

**Quote from a customer.** "For once, the numbers in the slides and in the
spreadsheet were the same, and the sheet already had our line names."
(imagined), a CFO at a Brazilian scale-up.

**Get started.** Open the pitch from any case.

## 3. FAQ

### Customer FAQ

- **Can I edit the case page?** The numbers no; they come from the case.
  The PM can write the text of the summary and choose which cards to show
  under "what we considered".
- **Does the Excel sheet change our model?** No. It's a separate sheet in
  your model's line structure. FP&A pastes or links it into their workbook.
- **Which version do these show?** The one stamped on top: the live draft,
  or a frozen version if you froze it.
- **Can I send the case page to someone without Mírdain?** Yes, it opens
  on its own and prints to PDF.
- **What does the tech team get?** The cost levers (team, timeline,
  infrastructure, AI cost) and the technical risks, each with its owner, in
  their own section.

### Internal FAQ

- **Why this, and why now?** The demo has to end with something a CFO would
  keep. Today's Defend tab and Excel export are close, but tables only.
- **What's the riskiest assumption, and how do we test it this week?** That
  CFOs prefer a page or dashboard over their own spreadsheet. Test: show the
  case page and the sheet to a CFO and watch which one they open first.
- **Which tenets are at stake, and how does this respect them?** Tenet 1:
  outputs are rendered from the stored case and the model; no output has a
  number of its own. Tenet 4: outputs say which version they show. Rounding
  half-even happens only in the outputs.
- **What's hardest to build, and does it fit the deadline?** The Excel sheet
  in the company's own lines depends on company setup (PRD 02). Without a
  signed profile, it uses the standard lines and says so.
- **What are we choosing not to do?** Writing into the company's own
  workbook (founder's choice, 2026-11-03: a separate sheet). A slide deck
  file. Tracking actuals after approval: Track stays in the product but is
  not in the 2026-12-10 demo.
- **What would make us cut it?** If late, the dashboard goes first, then the
  page falls back to the current Defend tab. Freeze stays as long as
  possible: it's already built, and it's the demo's closing beat.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience leaves with the case page in hand | The page opened and printed in the demo | Demo run |
| Customer conversations | CFOs say what they'd do with the sheet | 1 of 2 CFOs says FP&A would paste it into the model | Interview notes |
| After the demo | Someone asks for the case page of their own case | 1 request | Follow-ups |

**Failure looks like:** CFOs ignore the page and ask for "the spreadsheet
with formulas". Then the sheet becomes the main output, and we revisit the
open decision on formulas.

---

# Part B: Definition

## 5. User stories

- As a PM, I want the case turned into a story automatically, so that I
  don't rebuild my work as slides the night before.
- As a CFO, I want one screen with the ask, the result and what has to be
  true, so that the meeting is about the assumptions.
- As FP&A, I want the feature's P&L in our own lines, so that I can add it
  to our model without retyping.
- As a tech lead, I want to see what was assumed about my team's work, so
  that I can stand behind the cost numbers.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | A case page with the seven beats: the question and the ask, do nothing, how the bet pays, what has to be true, how sure we are, what we considered, the deal | must | Tarumã's page shows all seven with charts |
| R2 | The case page opens on its own (no app needed) and prints cleanly to PDF | must | A saved page opens on another computer; the PDF has no cut charts |
| R3 | A dashboard: one screen with the ask, net impact, payback against the bar, the top levers and confidence | should | Fits one screen on the demo laptop |
| R4 | An Excel sheet with the feature's P&L in the company's own lines, monthly, per scenario, plus assumptions and sources | must | Line names match Tarumã's budget model; values match the app |
| R5 | Every output stamped with version (live draft or frozen), date and owner | must | All three outputs show the same stamp |
| R6 | The same numbers in every output | must | Payback and net impact are identical in the page, the dashboard and the sheet |
| R7 | A section for the tech team: cost levers and technical risks with owners | should | The page lists team, timeline, infrastructure and AI cost with owners |
| R8 | Freeze the version that goes to approval; the frozen version can't be edited, and the live draft continues beside it | should | Freezing stamps "Frozen: Approved by the CFO" on every output, and editing the draft doesn't change them |
| R9 | The feature's effect on the company's value, two ways side by side: NPV of incremental free cash flow (DCF, Finance's discount rate) and incremental revenue × an EV/Sales multiple with its source, date and range; per scenario | should | Tarumã's page shows both values for the three scenarios, and the multiple links to its source |
| R10 | **The analysis behind the numbers** (added 2026-11-18): every gap the PM closed in the brief (PRD 03, R7), with what was found, its source, who and when, and for an applied one the assumption it changed (before → after). Every assumption it changed cites it as its source. The bar and, when the case misses it, the PM's justification sit beside the result | must | The Pix pitch lists the closed gaps; the fraud and error loss rate cites "Risk team benchmark" and shows 0.05% → 0.25%; the missed bar shows Ana's justification |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| Every number, chart and scenario | computed | The model, on the stored case |
| The ask, the bar, the summary text | entered | The PM (brief and pitch) |
| "What we considered" | entered and suggested | Cards the PM adopted or dismissed (PRD 05) |
| Sources of facts | found | As stored with each card |
| Line structure of the sheet | entered | The signed company profile (PRD 02) |
| EV/Sales multiple | found | A sourced benchmark the PM accepted |
| Discount rate | entered | Finance, at setup (PRD 02 R9) |

- Money in BRL, rounded half-even only in the outputs. Both languages; the
  output follows the PM's chosen language.
- **Terms (pt-BR):** pitch = *apresentação do caso*; case page = *página do
  caso*; dashboard = *painel*; version stamp = *carimbo de versão*.

## 8. Out of scope and cut order

- **Not in this PRD:** a slide deck file, writing into the company's
  workbook, Excel with live formulas, tracking actuals (Track, out of the
  demo), sharing links.
- **If late, cut in this order:** tech section (R7, keep it in the page
  body) → dashboard (R3) → freeze (R8) → the case page falls back to
  today's Defend tab plus the Excel sheet.

## 9. In the demo

- **Script beat:** the close. "The meeting is tomorrow." Open the pitch: the
  case page with its seven beats, the dashboard, then download the sheet and
  open it next to Tarumã's budget model: same line names. **Closing beat:**
  the CFO approves, Ana freezes the version, and the stamp changes on every
  output. "From here, every month we compare this frozen version with what
  actually happened." The demo ends there; Track itself is not shown.
- **What the audience sees:** one story, three formats, the same numbers,
  in the company's own language.
- **If Claude, MCP or the web search fails:** nothing here depends on them.

## 10. Open questions

- Is the dashboard part of the case page (its first screen) or a separate
  output?
- Does the case page need the company's logo and colors?
- Should the sheet include formulas that reference its own assumptions, or
  values only? (open decision "Excel with formulas?")

## Change log

- 2026-11-18: R10 added: the analyses the PM recorded while closing gaps are the pitch's sources, and a missed bar shows the PM's justification (decision log).

- 2026-11-03: first draft, from the founder's journey diagram.
- 2026-11-03: freeze (R8) raised from could to should; it is the demo's
  closing beat and points to Track without demoing it.
- 2026-11-12: R9 added, the valuation effect (DCF and EV/Sales; decision
  log, 2026-11-12).
- 2026-12-04: the company forecast (decision log, 2026-12-04). After the
  pitch, the PM or the Head of Product adds the feature to the forecast
  with a frozen version, or takes it out; only features in the forecast
  can be switched on in Company projections.
- 2026-12-04: R4 built as a "Company P&L lines" sheet in the workbook:
  the case on its product's own lines (the revenue and cost lines the
  product team chose, by name), years 1 to 3 per scenario, by the same
  rules as Company projections (net revenue grossed up at the product's
  statement rate, costs before the tax on profit), so the workbook and the
  projections agree. Yearly, not monthly: the monthly P&L is already the
  "Monthly P&L" sheet. The landing is today's choice, not frozen with the
  version.
- 2026-12-11: the founder's review: the box at the top (decision log).
