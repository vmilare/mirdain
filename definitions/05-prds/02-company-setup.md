# PRD 02: Company setup

- **Status:** draft
- **Feature:** F28 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N3 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 0 setup
- **Demo plan:** stage 2 in `../02-workplan/demo-plan.md`
- **Mock:** pending (week 1 clickable mock)
- **Last updated:** 2026-11-04

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | FP&A or the controller, who sets the company up once, usually with the Head of Product. The trigger is the first time a PM's case has to reach Finance. |
| What is their problem or opportunity? | "Show me how my initiative becomes P&L lines, correctly" (N3), from Finance's side: "that's not how we calculate it here". A PM's case uses its own lines, its own churn definition and the wrong taxes, so Finance rebuilds it before they can even judge it. |
| What is the most important benefit? | **Every case is built on the company's own financial model, and proven to reproduce it**, so Finance reviews assumptions instead of rebuilding arithmetic. |
| How do we know what they need? | **Guess.** The founder's call (decision log, 2026-11-03) and the value proposition grid, where FP&A is the only alternative that fits the company model. `untested`. Test: ask CFOs whether they'd let a tool read their FP&A model, and on what conditions; ask FP&A how long they spend checking a PM's case. |
| What does the experience look like? | 1. FP&A fills a short registration: name, employees, sector, products and offerings with their standard prices. 2. They add the company's financial goals for the year. 3. They upload the company's Excel model. 4. An agent reads it and proposes a company profile: the P&L lines, the parameters (taxes, payroll charges, unit costs) and the logic, each pointing to a cell. 5. The app reproduces the spreadsheet line by line, shows any difference with its reason, and FP&A signs off. |

## 2. Press release

**Headline:** Case Lab learns your company's numbers before the first case is built.

**Subheading:** For finance teams at Brazilian scale-ups: upload your
financial model once, and every product case speaks your language and
matches your spreadsheet.

**São Paulo, 2026-12-10.** Case Lab now reads a company's own Excel
financial model and adapts to it: its P&L lines, its taxes, how it counts
churn and revenue. Before Finance signs off, Case Lab proves it reproduces
the spreadsheet line by line.

**The problem.** When a PM brings a business case, Finance's first job is
rebuilding it: different P&L lines, a different churn definition, taxes
left out. The case dies on arithmetic before anyone discusses the idea.

**The solution.** Finance uploads the model the company already keeps. An
AI agent reads it and proposes how the company works, with a cell reference
for every piece. Case Lab's tested engine then runs on the company's own
inputs and shows whether it gets the same numbers. Nothing is used until a
person in Finance signs it.

**Quote from us.** "We didn't want Finance to trust our model. We wanted
our model to earn it, by reproducing theirs." (imagined), founder.

**How it works.** Register the company and its goals. Upload the budget
model. Review the proposed profile and the reconciliation report. Sign. From
then on, every case in Case Lab uses your lines, your logic and your goals.

**Quote from a customer.** "It matched our 2027 budget except for one
hard-coded adjustment, and it told us which cell. I've never seen a PM's
case start from our own model." (imagined), an FP&A manager at a Brazilian
scale-up.

**Get started.** Upload your current budget model in My Company.

## 3. FAQ

### Customer FAQ

- **Do we have to do this before any PM can start?** No. Without setup,
  cases use Case Lab's standard templates and say so on every screen.
- **What does the agent read, and where does it go?** The workbook you
  upload: sheets, formulas and values. In this version the file stays on the
  computer running Case Lab, and the agent runs in your own Claude.
- **Does the AI change our numbers?** No. The agent only proposes a profile.
  The numbers are computed by Case Lab's tested engine, and the profile is
  used only after someone in Finance signs it.
- **What if our model does something Case Lab can't?** The agent marks it,
  the reconciliation shows the difference and the reason, and a person
  decides whether to accept it, adjust it, or keep it as an entered number.
- **What happens when our budget changes?** Upload the new version. The
  agent proposes what changed. Cases in progress can move to the new
  profile, with every changed number shown.
- **Why do you ask for our financial goals?** So every case is judged
  against them: a feature that pays back but misses the year's goal is
  shown as such.

### Internal FAQ

- **Why this, and why now?** The founder sees it as the selling point to
  both Product and Finance (decision log, 2026-11-03). It's in the demo by
  the founder's decision, as full ingestion.
- **What's the riskiest assumption, and how do we test it this week?** That
  CFOs let a tool, and an AI, read their financial model. If they won't, the
  feature has no customer. Test: ask it in the first CFO conversation, this
  week.
- **Which tenets are at stake, and how does this respect them?** Tenet 1:
  the agent writes a profile, never code; the same tested engine computes
  for every company. Tenet 3: the profile is a suggestion until Finance
  signs it. Tenet 6: the demo uses a fictional Tarumã workbook, never a real
  company's.
- **What's hardest to build, and does it fit the deadline?** By far the
  hardest piece in the plan. Today the model is one fixed formula for one
  kind of initiative. To read any company's logic, it has to adapt to a
  company's profile, and the reconciliation has to compare it with a
  spreadsheet. How is still open (for example, formulas described as data
  that one tested calculation reads); it's chosen in week 1. With five
  weeks for six PRDs, it does not fit in full without cutting elsewhere.
  Section 8 says what goes first.
- **What are we choosing not to do?** Live sync with the company's systems,
  editing the company's file, reading macros, files other than .xlsx.
- **What would make us cut it?** A CFO conversation saying no company would
  share its model, or the engine work running past week 3.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience sees the app reproduce a spreadsheet and name the one cell it couldn't | The reconciliation report shown live, with one explained difference | Demo run |
| Customer conversations | CFOs and FP&A agree to share a (sanitized) model | 1 of 2 CFOs says yes, with conditions | Interview notes |
| After the demo | A company sends a real model to try setup | 1 company | Follow-ups |

**Failure looks like:** CFOs refuse to share their model under any
condition. Then setup shrinks to the registration form and goals, and the
standard templates stay the engine.

---

# Part B: Definition

## 5. User stories

- As FP&A, I want to register the company, its offerings and their standard
  prices, so that every case starts from what we actually sell.
- As FP&A, I want to enter the financial goals the CFO set, so that every
  case is judged against them.
- As FP&A, I want to upload our financial model and get a proposed profile
  with cell references, so that I can check how the app understood us.
- As FP&A, I want a line-by-line reconciliation with our spreadsheet, so
  that I trust the app's numbers before any PM uses them.
- As FP&A, I want to sign off the profile and own it, so that nobody uses a
  profile Finance hasn't approved.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | A registration form: name, employees, sector, products and offerings with standard pricing | must | Tarumã's registration can be filled and edited, and shows in My Company |
| R2 | Company goals: the organization's financial goals for the year (for example revenue, contribution margin, payback rules) | must | Goals show in My Company and are available to every case |
| R3 | Upload the company's Excel model | must | A .xlsx uploads, and the app lists its sheets |
| R4 | The agent proposes a profile at three levels: P&L structure, parameters, logic; each item points to its sheet and cell | must | Each line of the proposed profile shows its cell reference |
| R5 | The agent flags what will cause trouble: hard-coded numbers, circular references, hidden sheets, links to other files | must | The fictional workbook's planted issues are all flagged |
| R6 | Reconciliation: the app runs the company's inputs and compares each line with the spreadsheet, showing match, difference and reason | must | The report shows every P&L line with its status |
| R7 | A person in Finance signs off the profile and becomes its owner; until then cases use the standard templates | must | A case shows "standard template" before sign-off and "company profile, signed by …" after |
| R8 | Uploading a new version proposes the changes, and shows which numbers would change in cases in progress | could | A second upload shows a list of changes |
| R9 | The agent maps each KPI of the product dashboard (PRD 01, section 7) to its inputs in the workbook and to the company's own definition, or marks it missing. Finance also sets the LTV horizon and discount rate (defaults: 36 months, the company's cost of capital). Finance signs both with the profile | should | Tarumã's map points each KPI to its cells and marks paid CAC as missing (no new customers by channel in the workbook) |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| Registration, offerings, prices, goals | entered | FP&A (goals as the CFO set them) |
| Sheets, formulas and values of the workbook | entered | The uploaded file, read as it is |
| Proposed profile (lines, parameters, logic) | suggested | The agent, with cell references; waits for sign-off |
| Issues in the workbook | suggested | The agent |
| Reconciled values and differences | computed | The engine, run on the company's inputs, compared with the file's values |
| Signed profile | entered | Accepted by a named person in Finance |

- The profile keeps its history. Cases frozen later keep the profile they
  were built with.
- Money in BRL, rounded only when shown. Both languages.
- **Terms (pt-BR):** company setup = *configuração da empresa*; company
  profile = *perfil financeiro da empresa*; reconciliation = *conciliação*;
  goals = *metas financeiras*; sign-off = *aprovação*.

## 8. Out of scope and cut order

- **Not in this PRD:** live sync with ERP or BI, writing into the
  company's workbook, macros, Google Sheets, more than one model per company.
- **If late, cut in this order:** model updates (R8) → the logic level of
  the profile (keep structure and parameters, reconciled; logic stays the
  standard template's) → reconciliation of anything but the P&L totals.
  The registration form and goals (R1, R2) are never cut.

## 9. In the demo

- **Script beat:** right after the opening, where the digital account's
  dashboard showed "standard template" and a missing paid CAC (PRD 01).
  "Before any PM goes further, Finance teaches the app how Tarumã counts."
  Show the registration, upload the fictional Tarumã budget model, show
  the proposed profile with cell references, the KPI map, and the
  reconciliation ("matches every line except one"). Sign off as the FP&A
  user, then go back to the dashboard, now filled with Tarumã's cells.
- **What the audience sees:** the app adapting to a company's own
  spreadsheet, and proving it.
- **If Claude, MCP or the web search fails:** a profile proposed earlier is
  already waiting for review; continue from the reconciliation.

## 10. Open questions

- Which goals does a CFO actually set for initiatives: payback, margin,
  revenue, headcount? (Ask in CFO conversations.)
- What does the fictional Tarumã workbook contain, and which issues do we
  plant on purpose?
- Who signs off: FP&A or the controller? (The CFO doesn't log in;
  decision log, 2026-11-04.)
- Is setup self-serve, or an onboarding service we sell? (open decisions)

## Change log

- 2026-11-03: first draft, from the founder's journey diagram. Full
  ingestion is in the demo by the founder's decision.
- 2026-11-04: R9 added, the KPI map that the product dashboard (PRD 01)
  reads.
- 2026-11-04: FP&A enters the CFO's goals and signs off, since the CFO
  doesn't log in; R9 adds the LTV horizon and discount rate.
- 2026-11-04: the demo beat returns to PRD 01's dashboard after sign-off
  (before-and-after).
