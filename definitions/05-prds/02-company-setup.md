# PRD 02: Company setup

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R1 (must, build):** a small edit form on Company › Overview for the
>   registration details (headquarters, founding year, website, description,
>   sector tags, officers), with history. Products and their pricing stay in
>   Products, so R1 no longer covers them.
> - **R3 and R4 (must, build), rewritten: self-serve from the company's own
>   Excel.** Finance uploads the workbook it already has. Mírdain Bot
>   proposes a line-by-line mapping, from its sheets and cells to the
>   profile's lines, as proposals. Finance accepts or fixes each line, and
>   the app reads the numbers through the accepted mapping, so the bot never
>   types a number (tenet 3). Our template stays as the fallback, for a file
>   the bot can't read and for the demo. Needs MCP tools to read the
>   workbook and propose the mapping, a skill section and a mapping review
>   screen.
> - **Company context for the bot (must, build):** one MCP tool returns the
>   registration and the signed profile (the statements, goals and launch
>   plan already have theirs), and the skill reads the company first, before
>   it proposes anything.
> - **R6 (must), rewritten:** the replay goes down to contribution margin:
>   revenue, taxes on revenue and variable costs. Fixed costs and the lines
>   below are shown as taken from the file, and the screen says so.
> - **R8 (could):** after the demo, with Track.
> - **R9:** the KPI map comes from the mapping (PRD 01 R10).
> - **R12:** built through PRD 08's launch case, which joins the forecast.
> - **R14 (build), rewritten:** one workbook. The past statements as
>   uploaded, then the projected months, on the same lines, as one timeline.
>   It replaces the pro forma-only export.
> - **Open questions answered:** setup is self-serve. Anyone with the
>   Finance role signs, and their name is recorded. The PM doesn't pick the
>   goal a feature serves: the model marks pro or against, and Mírdain Bot
>   explains it. Still open, for interviews: which goals CFOs set, and which
>   operating figures FP&A closes.

> **Partly built ahead of review (2026-12-02; Company tabs redesigned
> 2026-12-03).** Built: the past statements as three sheets (income
> statement split by product, balance sheet, cash flow), with a template
> to download (R3); the checks: missing lines, negatives, a month whose
> tax on revenue strays from the usual rate (the fictional file's planted
> month), a balance sheet that doesn't balance, a cash flow that doesn't
> tie to cash (R5); the profile with each figure's cells (R4, computed by
> the app, not proposed by an agent); the replay of each month's revenue
> (R6, revenue only); Finance's sign-off (R7); the registration details
> on the Overview, as demo data (R1, read-only); the three statements on
> screen by month, quarter, LTM or year, split by product (R10); cash burn
> and runway from the cash flow statement, with gross burn and the bridge
> from net income (R11); the pro forma, 36 months, revenue as the anchor,
> with each feature's case switched off or on in a scenario (R12); the
> company's valuation on it, with and without the features. Company's
> tabs (decision log, 2026-12-03): Overview, Financial statements (the
> three on one page), Company projections (pro forma statements, cash burn
> and runway, valuation, and the goals followed on it), Company setup
> (five steps: upload, checks, what the cases take from the company,
> sign, the company's goals). Users moved to Settings; the
> Goals tab went on 2026-12-04. The company's goals (R2 as revised and
> R13, 2026-12-04): the Head of Product writes them in plain words, the
> analyst proposes at most three checkable goals, Finance accepts them,
> picks the main one and retires them, with every decision kept; each is
> checked on the pro forma, and each product and feature shows pro or
> against; a feature against a goal needs its PM's review before its
> pitch is frozen.
> Not built: an editable registration form (R1 is read-only demo data),
> the agent's part of the profile (R4, R9), profile updates (R8), adding
> products to the pro forma (R12), exporting the statements (R14 in
> part). Built on 2026-12-04: the pro forma's export (R14), as on screen,
> with the features switched on.

- **Status:** partly built ahead of review (2026-12-02); reviewed by the founder on 2026-12-11 (box at the top)
- **Feature:** F28 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N3 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 0 setup
- **Demo plan:** stage 2 in `../02-workplan/demo-plan.md`
- **Mock:** pending (week 1 clickable mock)
- **Last updated:** 2026-11-17


> **Revision 2026-11-17: the company's financials.** The founder's new
> structure (decision log, 2026-11-17) puts the company's financials in
> the Company area of the app. On top of R1 to R9, this PRD adds:
>
> | # | Requirement | Priority | Done when |
> |---|---|---|---|
> | R10 | The three financial statements (income statement, balance sheet, cash flow) from the signed profile, month by month, with a split by product where the operating figures allow it | must | Tarumã's statements show for Oct 2026, and the income statement can be split into digital account and partner credit |
> | R11 | Cash burn and runway: monthly net cash burn from the cash flow statement, and its projection with the months of runway left | must | Tarumã's burn and runway show, computed by the model, with their formula |
> | R12 | Pro forma statements: the company's projection plus the chosen products' and features' cases, each in its pessimistic, base or optimistic scenario | should | Adding the Pix feature's base case changes the pro forma income statement and the runway |
> | R13 | Goal management: FP&A adds, edits and retires the company's goals (R2) and the bar; every change is kept in a history | must | A goal's change shows who made it and when |
> | R14 | Export the statements and pro forma to .xlsx, besides the import in R3 | should | The exported file opens in Excel with the same numbers as the screen |
>
> Every figure comes from the engine (tenet 1). Splitting statements by
> product needs a rule for shared costs; it's open until the spec.

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | FP&A or the controller, who sets the company up once, usually with the Head of Product. The trigger is the first time a PM's case has to reach Finance. |
| What is their problem or opportunity? | "Show me how my initiative becomes P&L lines, correctly" (N3), from Finance's side: "that's not how we calculate it here". A PM's case uses its own lines, its own churn definition and the wrong taxes, so Finance rebuilds it before they can even judge it. |
| What is the most important benefit? | **Every case is built on the company's own financial model, and proven to reproduce it**, so Finance reviews assumptions instead of rebuilding arithmetic. |
| How do we know what they need? | **Guess.** The founder's call (decision log, 2026-11-03) and the value proposition grid, where FP&A is the only alternative that fits the company model. `untested`. Test: ask CFOs whether they'd let a tool read their FP&A model, and on what conditions; ask FP&A how long they spend checking a PM's case. |
| What does the experience look like? | 1. FP&A fills a short registration: name, employees, sector, products and offerings with their standard prices. 2. They add the company's strategic goals (up to 3, ideally 1, as agreed with investors or the board) and the financial bar. 3. They upload an Excel file with the past 24 months: income statement, balance sheet, cash flow statement and monthly operating figures. 4. An agent reads it and proposes a company profile: which of the engine's drivers the company has, its P&L lines and parameters (taxes, payroll charges, unit costs), each pointing to a cell. 5. The app replays the past months from the drivers, compares each line with the statements, shows any difference with its reason, and FP&A signs off. |

## 2. Press release

**Headline:** Mírdain learns your company's numbers before the first case is built.

**Subheading:** For finance teams at Brazilian scale-ups: upload your
past statements once, and every product case speaks your language and
matches your numbers.

**São Paulo, 2026-12-10.** Mírdain now reads a company's past financial
statements and operating figures and adapts to them: its P&L lines, its
taxes, how it counts churn and revenue. Before Finance signs off, Mírdain
proves it reproduces the company's past months line by line.

**The problem.** When a PM brings a business case, Finance's first job is
rebuilding it: different P&L lines, a different churn definition, taxes
left out. The case dies on arithmetic before anyone discusses the idea.

**The solution.** Finance uploads the statements the company already closes
every month. An AI agent reads them and proposes how the company works, with
a cell reference for every piece. Mírdain's tested engine then replays the
past from the company's own drivers and shows whether it gets the same
numbers. Nothing is used until a
person in Finance signs it.

**Quote from us.** "We didn't want Finance to trust our model. We wanted
our model to earn it, by reproducing their history." (imagined), founder.

**How it works.** Register the company and its goals. Upload the past
statements. Review the proposed profile and the reconciliation report. Sign. From
then on, every case in Mírdain uses your lines, your logic and your goals.

**Quote from a customer.** "It replayed our last two years except for one
one-off adjustment, and it told us which cell. I've never seen a PM's
case start from our own model." (imagined), an FP&A manager at a Brazilian
scale-up.

**Get started.** Upload your last 24 months in My Company.

## 3. FAQ

### Customer FAQ

- **Do we have to do this before any PM can start?** No. Without setup,
  cases use Mírdain's standard templates and say so on every screen.
- **What does the agent read, and where does it go?** The workbook you
  upload: the three statements and the operating figures, as values. In this version the file stays on the
  computer running Mírdain, and the agent runs in your own Claude.
- **Does the AI change our numbers?** No. The agent only proposes a profile.
  The numbers are computed by Mírdain's tested engine, and the profile is
  used only after someone in Finance signs it.
- **What if our model does something Mírdain can't?** The agent marks it,
  the reconciliation shows the difference and the reason, and a person
  decides whether to accept it, adjust it, or keep it as an entered number.
- **What happens when a new month closes?** Upload the new version. The
  agent proposes what changed. Cases in progress can move to the new
  profile, with every changed number shown.
- **Why do you ask for our goals?** The strategic goal (for example,
  increase retention) decides which levers every case looks at first. The
  financial bar (payback, budget) is what every case is judged against.
- **Why all three statements?** The income statement gives the P&L lines;
  the cash flow and the balance sheet give free cash flow and net cash,
  which the valuation needs (DCF and EV/Sales).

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
  signs it. Tenet 6: the demo uses fictional Tarumã statements, never a real
  company's; public results (Nubank's) only guide which ratios are
  realistic.
- **What's hardest to build, and does it fit the deadline?** By far the
  hardest piece in the plan. Today the model is one fixed formula for one
  kind of initiative. To fit any company, it becomes a driver tree described as
  data, filled from the company's history (technical decision,
  2026-11-12), and the reconciliation replays the past months. With five
  weeks for six PRDs, it does not fit in full without cutting elsewhere.
  Section 8 says what goes first.
- **What are we choosing not to do?** Live sync with the company's systems,
  editing the company's file, reading the budget model's formulas,
  macros, files other than .xlsx.
- **What would make us cut it?** A CFO conversation saying no company would
  share its statements, or the engine work running past week 3.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience sees the app replay Tarumã's past months and name the one cell it couldn't | The reconciliation report shown live, with one explained difference | Demo run |
| Customer conversations | CFOs and FP&A agree to share (sanitized) statements | 1 of 2 CFOs says yes, with conditions | Interview notes |
| After the demo | A company sends a real model to try setup | 1 company | Follow-ups |

**Failure looks like:** CFOs refuse to share their statements under any
condition. Then setup shrinks to the registration form and goals, and the
standard templates stay the engine.

---

# Part B: Definition

## 5. User stories

- As FP&A, I want to register the company, its offerings and their standard
  prices, so that every case starts from what we actually sell.
- As FP&A, I want to enter the goal agreed with our investors and the
  financial bar the CFO set, so that every case looks at the right levers
  and is judged against the same bar.
- As FP&A, I want to upload our past statements and get a proposed profile
  with cell references, so that I can check how the app understood us.
- As FP&A, I want a line-by-line replay of our past months, so that I
  trust the app's numbers before any PM uses them.
- As FP&A, I want to sign off the profile and own it, so that nobody uses a
  profile Finance hasn't approved.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | A registration form: name, employees, sector, products and offerings with standard pricing | must | Tarumã's registration can be filled and edited, and shows in My Company |
| R2 | Company goals (revised 2026-12-04): the Head of Product writes in plain words what the company intends for the next few years; the analyst translates it into at most 3 goals the model can check (a measure, at least or at most, a value, and a month or "every month"), quoting the words each comes from; Finance accepts each one and marks the main one. Each goal is checked on the pro forma; each product and feature shows pro or against; a feature against a goal needs its PM's review before its pitch is frozen. The financial bar was removed on 2026-12-04: a feature's case pays back by the main goal's month | must | Tarumã's goals are checked on the pro forma, and the Pix feature shows which it works against |
| R3 | Upload an .xlsx with the past 24 months: income statement, balance sheet, cash flow statement, and monthly operating figures | must | Tarumã's file uploads and the app lists the four sheets |
| R4 | The agent proposes a profile: which drivers of the engine's library the company has, its P&L lines and its parameters; each item points to its sheet and cell | must | Each line of the proposed profile shows its cell reference |
| R5 | The app checks the file: the balance sheet balances, the cash flow ties to the change in cash, operating figures agree with the P&L (for example customers × revenue per customer); the agent flags months that don't | must | The fictional file's planted issue (one month that doesn't tie) is flagged |
| R6 | Reconciliation: the engine replays each past month from the drivers and compares each P&L line with the statements, showing match, difference and reason | must | The report shows every P&L line with its status |
| R7 | A person in Finance signs off the profile and becomes its owner; until then cases use the standard templates | must | A case shows "standard template" before sign-off and "company profile, signed by …" after |
| R8 | Uploading a new version proposes the changes, and shows which numbers would change in cases in progress | could | A second upload shows a list of changes |
| R9 | The agent maps each KPI of the product dashboard (PRD 01, section 7) to its inputs in the workbook and to the company's own definition, or marks it missing. Finance also sets the LTV horizon and discount rate (defaults: 36 months, the company's cost of capital). Finance signs both with the profile | should | Tarumã's map points each KPI to its cells and marks paid CAC as missing (no new customers by channel in the workbook) |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| Registration, offerings, prices, goals | entered | FP&A (goals as the CFO set them) |
| The statements and operating figures | entered | The uploaded file, read as it is |
| Proposed profile (lines, parameters, logic) | suggested | The agent, with cell references; waits for sign-off |
| Checks that fail (unbalanced month, cash that doesn't tie) | computed | The app |
| Explanations of those issues | suggested | The agent |
| Reconciled values and differences | computed | The engine, run on the company's inputs, compared with the file's values |
| Signed profile | entered | Accepted by a named person in Finance |

- The profile keeps its history. Cases frozen later keep the profile they
  were built with.
- Money in BRL, rounded only when shown. Both languages.
- **Terms (pt-BR):** company setup = *configuração da empresa*; company
  profile = *perfil financeiro da empresa*; reconciliation = *conciliação*;
  goals = *metas estratégicas*; bar = *régua financeira*;
  income statement = *DRE*; balance sheet = *balanço patrimonial*; cash flow
  statement = *demonstração do fluxo de caixa*; sign-off = *aprovação*.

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
  Show the registration, upload Tarumã's fictional past 24 months, show
  the proposed profile with cell references, the KPI map, and the
  replay ("matches every month except one"). Sign off as the FP&A
  user, then go back to the dashboard, now filled with Tarumã's cells.
- **What the audience sees:** the app adapting to a company's own
  numbers, and proving it.
- **If Claude, MCP or the web search fails:** a profile proposed earlier is
  already waiting for review; continue from the reconciliation.

## 10. Open questions

- Which goals does a CFO actually set for initiatives: payback, margin,
  revenue, headcount? (Ask in CFO conversations.)
- Which monthly operating figures do FP&A teams already close, and do
  they match our driver library? (Ask FP&A.)
- Does the PM pick which company goal a feature serves, in the brief?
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
- 2026-11-12: the input is the past 24 months (three statements plus
  operating figures), not the budget model; reconciliation replays the
  past; goals are strategic, up to 3 (R2-R6 rewritten; decision log,
  2026-11-12).
- 2026-11-17: the company's financials join this PRD (revision box at the
  top): statements split by product, cash burn and runway, pro forma,
  goal management, export (R10 to R14).
- 2026-12-03: Company tabs redesigned after the founder's review, laid out
  like a data terminal's company page: an Overview (corporate data,
  officers, financial highlights, product mix, recent activity), the
  three statements (R3, R10), burn from the cash flow (R11), the pro
  forma with features switched on or off (R12) and a Valuation tab
  (decision log, 2026-12-03).
- 2026-12-04: the demo's statements reworked into a funded scale-up
  narrowing its losses (capex 6% of net revenue, a Series C in May 2025,
  R$ 8.2M a month of net burn, 32 months of runway). With no profit to
  tax, the profile keeps the standard tax rate and the pro forma uses it
  too (decision log, 2026-12-04).
- 2026-12-04: R2 revised and built with R13 (decision log, 2026-12-04):
  goals written in plain words, translated by the analyst into at most
  three checkable goals, accepted by Finance; checked on the pro forma,
  products and features pro or against, the PM's review before freezing
  a pitch that works against one. Company setup gains a fifth step.
- 2026-12-04: Company › Goals removed (decision log, 2026-12-04). The bar
  moved into setup's goals step; the products and features table moved
  into Company projections, under the goals; old links open Company
  projections. Features › Goals (a placeholder) removed too.
- 2026-12-04: the bar removed (decision log, 2026-12-04). The goals are the
  only targets; a feature's case pays back by the main goal's month.
- 2026-12-04: Finance's queue of proposed P&L lines in company setup; an
  accepted line joins the statements template under its product, and the
  pro forma projects it at its share of its type; features land on their
  product's lines (decision log, 2026-12-04).
- 2026-12-04: R14 built for the pro forma: "Download for Excel" on
  Company projections writes the three statements and each product's lines
  for the period and the features switched on, values as the model
  computed them. The statements' own export stays open. The demo's
  fallback now uploads the statements as Carla ahead, so a failed upload
  leaves only her signature to show.
- 2026-12-11: the founder's review: the box at the top (decision log).
