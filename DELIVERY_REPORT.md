# Mírdain: delivery report

- **Author:** Victor Milare
- **Period:** 2026-10-17 to 2026-12-11
- **Path:** new project
- **Repository:** https://github.com/vmilare/mirdain (public). This
  report is `DELIVERY_REPORT.md` at the repository's root.

---

## 1. What Mírdain is

A product manager (PM) at a Brazilian scale-up has an idea and a doubt:
*"Is X a good idea, and how do I defend it?"* To get a squad and a budget,
they have to answer in P&L terms, in the CFO's language. Today they have
poor options. Spreadsheets calculate correctly but don't record where an
assumption came from or who owns it. Chatbots draft quickly, but their
numbers can't be reproduced or audited, so a CFO won't trust them. FP&A is
trusted but slow, and the PM loses ownership of the case. Once an
initiative is funded, almost nobody checks whether it delivered.

Mírdain is a web app, plus an MCP server and a Claude skill, that turns
the PM's idea into a P&L case the CFO can audit, and later checks whether
the case came true. Two things set it apart from a spreadsheet plus a
chatbot:

- **Every number comes from a deterministic financial engine** that is
  unit-tested and auditable. AI proposes hypotheses, evidence and
  challenges, but it never produces a number.
- **It never answers yes or no.** It shows what has to be true and how
  confident we are, and the PM decides.

The working hypothesis for the customer: the PM is the user, the Head of
Product is the champion, and the CFO gives the final approval. Finance
(FP&A) sets the company up once and reads everything.

**Success, for this project,** meant a live, end-to-end demo on a
fictional company, Tarumã, a Brazilian payment institution. The demo
runs from Tarumã's past statements, through a feature's case, to a frozen
pitch and the company's projections with and without it, with every
figure computed by tested code.

### The vision

**Every investment decision a company makes becomes a case Finance can
audit, and is later checked against what really happened.**

**Where the idea came from.** Mírdain started with a conversation with the
CFO of a Brazilian startup. The company needed someone to do exactly this
job: turn each product initiative into numbers the CFO could stand
behind. The numbers weren't only for deciding internally. The CFO also
had to show the startup's venture capital investors that the money going
into each initiative was well spent, and what return to expect in the
coming months. Nobody at the company was doing that work. Mírdain is
built to fill that role: the PM builds the case, Finance checks it, and
the CFO takes numbers that hold up to the investors.

Today a product bet is argued once, in a deck, and then forgotten.
Mírdain closes the loop:

```mermaid
flowchart LR
  I["Idea"] --> C["Case<br/>Finance can audit"]
  C --> D["Decision<br/>frozen version"]
  D --> A["Actuals<br/>month by month"]
  A --> L["A company that learns<br/>how good its forecasts are"]
  L -.-> I
```

The prototype covers the first three steps: from the idea to an
approved case on the company's P&L. Track, comparing the frozen case
with actuals, closes the loop. It's the product's fourth goal, left for
after the prototype.

### Why a company would choose it

A PM today has three ways to defend a bet. Each fails in a different
way, and Mírdain is built to beat all three:

| Today | Where it fails | What Mírdain does instead |
|---|---|---|
| A spreadsheet | It calculates, but nobody can trace where an assumption came from, who owns it, or why it changed | A tested engine on the company's own signed figures, with every assumption's source, owner and history |
| A chatbot | It drafts fast, but its numbers can't be reproduced, so the CFO won't trust them | AI that does the analyst's legwork (evidence, gaps, challenges) and never produces a number |
| Asking FP&A | Trusted, but slow, and the PM loses ownership of the case | Self-serve for the PM, in the company's own P&L lines, with Finance reading and deciding |

On top of that, every case is checked against the company's own goals
before it's frozen, and, once Track is built, against what actually
happened.

For the CFO, the payoff reaches beyond the company. A case built on the
company's audited numbers, with its return and payback stated per
scenario, is one the CFO can put in front of the investors. Later, the
CFO can show them which initiatives delivered.

**What would make it hard to copy.** A better AI model doesn't win this
market; trust and data do:
- **A learning loop:** a record of which forecasts came true, which grows
  with every case.
- **Brazilian depth:** taxes, including the 2026-2033 tax reform, payroll
  charges and Banco Central rules.
- **Finance's system of record:** it becomes the place where investment
  decisions are recorded and checked, inside the budget cycle.

The full reasoning, and what it takes to build each one, is in section
9.7.

**These are still hypotheses.** The need comes from one CFO's real
problem, but no structured customer interviews have been done yet. The
interviews are the first item in the backlog (section 9.6), designed to
test each claim above with more companies: who pays, which tools
companies run, which sources Finance trusts, and whether anyone checks
funded initiatives afterwards today.

## 2. How the project was approached

The product was shaped with three methods, each with its own place in the
repository:

- **Dan Olsen's Product-Market Fit Pyramid** (`definitions/03-ideation/`)
  set the target customer, their underserved needs, the value
  proposition, the feature set and the UX.
- **Amazon's Working Backwards** shaped the eight PRDs
  (`definitions/05-prds/`). Each one starts from the customer: five
  customer questions, a press release, an FAQ, then requirements with
  priorities and a testable "done when".
- **An adapted version of AWS's AI-Driven Development Lifecycle (AI-DLC)**
  turned each approved PRD into a tech spec (`engineering/tech_specs/`):
  inception splits the work into units, construction builds and tests each
  unit, and a human approval closes every stage.

Desk research grounded the demo: how Brazilian banks already offer Pix
through AI assistants, and public references for the fictional company's
statements. The work was planned as an ordered list of build steps and
tracked in a live build tracker, with a cut order agreed in advance in
case time ran short.

The product follows one journey, and the PRDs follow it too:

```mermaid
flowchart LR
  S["Company setup<br/>(Finance, once)<br/>PRD 02"] --> B["Brief<br/>PRD 03"]
  B --> D["Value drivers<br/>PRD 04"]
  D --> Z["Value sizing<br/>PRD 05"]
  Z --> P["Pitch<br/>PRD 06"]
  P --> F["Company forecast<br/>and projections"]
  P -.-> T["Track<br/>(after the demo)"]
```

A feature must finish each step before the next one opens. A finished
step stays readable and can be reopened with a reason. PRD 01 is the frame
around the journey, PRD 07 is the website in front of it, and PRD 08 runs
the same journey for a product that doesn't exist yet.

## 3. The product, PRD by PRD

Each PRD below is explained the same way: the problem it solves, what is
built, how it works, and what comes next. "What comes next" comes from
the founder's review of every PRD on 2026-12-11.

### PRD 07: Marketing website

**The problem.** Before anyone uses the product, they need to understand
what it is and why to trust it.

**What is built.** A single page in the product's look, in English and
Portuguese, that works on a phone. It covers the promise, the problem, how
the journey works, screenshots of the real app, who it's for (PM, Head of
Product, FP&A, CFO) and the principles that make the numbers trustworthy.
"Access the product" opens the app with the demo company.

**What comes next.** Public hosting waits for a trademark search on the
name.

### PRD 01: App structure

**The problem.** A scale-up thinks in companies, products and features,
and several people touch a case. The app has to mirror that, and record
who did what.

**What is built.** The app is organised as **Company → Product →
Feature**.
- Company holds the financials (PRD 02).
- Products are only things the company sells. Each has its own P&L, its
  own P&L lines and six metrics computed by the model: new users, churned
  users, NPS, revenue per user, lifetime value and acquisition cost.
- Features belong to one product and are listed in two blocks: in
  analysis and analysed.

Three roles sign in by picking their name:
- the **PM** builds cases;
- the **Head of Product** writes the company's goals and manages users;
- **Finance** reads everything and accepts a few things it owns.

Every change is recorded under the person who made it. A feature's page
has a single menu, its journey, and each step unlocks only when the one
before is finished.

**Why this shape.** A case has to be defended by a named person, and the
CFO needs to know who owns each number. Finance reads rather than edits,
so ownership stays with the product team.

**What comes next:**
- Three unit-economics cards: contribution margin per user, LTV/CAC and
  CAC payback, each with its formula and inputs on click.
- A source chip on every metric, naming the sheet and cell of the
  company's own file it came from.
- A cohort retention chart.
- A feature's goals shown together on its page: the metrics it aims to
  improve and the targets it commits to.

### PRD 02: Company setup

**The problem.** A case built on generic assumptions is easy for a CFO to
dismiss with "that's not how we calculate it here". The app has to learn
the company's real numbers first, and prove it learned them correctly.

**What is built.** Finance uploads 24 months of past statements: the
income statement split by product, the balance sheet and the cash flow
statement. The app then checks them the way an FP&A analyst would:
- the balance sheet balances;
- the cash flow ties to cash;
- every line is present;
- no month's tax on revenue strays from the usual rate (the demo file
  hides one month that doesn't, and the check catches it).

The app reads the company's profile from the file, with each figure's
cells, and replays each month's revenue from the products' drivers to
show it reproduces the past. Finance signs the profile, and from then on
every case uses it.

On top of that profile, Company shows:
- the three statements by month, quarter, last twelve months or year;
- cash burn and runway;
- a 36-month pro forma, with each feature's case switched on or off;
- the company's valuation, with and without the features.

The Head of Product writes the company's goals in plain words. Mírdain
Bot translates them into at most three goals the model can check, and
Finance accepts them. Every product and feature then shows whether it
works for or against each goal. A feature that works against a goal needs
its PM's written review before its pitch can be frozen.

**Why.** The engine adapts to a company through configuration, never
through new code, so every company runs the same tested engine. Goals
replace a generic payback bar: a case is judged by what this company is
trying to achieve.

**What comes next.** Setup becomes self-serve from **the company's own
Excel**, in whatever layout it already has:
- Mírdain Bot proposes a line-by-line mapping from the company's sheets
  and cells to the profile.
- Finance accepts or fixes each line.
- The app reads the numbers through the accepted mapping, so the bot
  never types a number.
- Our template stays as the fallback.

Also next:
- The replay extends down to contribution margin (revenue, taxes on
  revenue, variable costs).
- The registration details become editable.
- The export becomes one workbook: the past statements followed by the
  projection, as one timeline.

### PRD 03: Product brief

**The problem.** PMs start from what they already know, which is often
rough. The case needs a starting point that takes minutes, not a
template that takes days.

**What is built.**
- **The core:** the PM registers a feature with a name and a sentence,
  then answers the core in short fields: the customer, the need, the value
  proposition and the ask.
- **What it aims to improve:** they pick 1 to 3 product metrics, most
  important first.
- **Optional material:** screens of the change and research files.
  Mírdain Bot reads them, proposes findings with page references, and
  asks for another screen only when a step it can't see would change an
  assumption.
- **What's missing:** a list of gaps, each saying why it matters and
  which assumption it would change. Closing a gap records what was found;
  applying it to the case updates the assumption, with the finding as its
  evidence.
- **Risks:** the brief ends with the risks the PM already sees.

**Why.** Every important assumption must be grounded in evidence, and the
analysis behind it should survive into the pitch rather than disappear in
a chat.

**What comes next.** Once value drivers exist, the gaps are ranked by the
driver each one touches.

### PRD 04: Value drivers

**The problem.** Before sizing a feature, the PM needs to know what
actually moves the product's result, so effort goes where the money is.

**What is built.** The product's key metrics are ranked by how much they
move its results over 6, 12, 24 or 36 months. Two tornado charts show
this, one for contribution margin and one for net profit. Each metric
has a plausible range, which comes from:
- a benchmark Mírdain Bot found and the PM accepted; else
- the product's last twelve months; else
- ±10%, labelled as unsourced.

The PM confirms which drivers the feature moves, and in which direction,
and the model says whether each one helps or hurts the result. At
Tarumã, retention is by far the widest bar.

**Why.** These are the product's numbers, not the feature's. A feature's
own assumptions attach to them in the next step, so the business itself
is never up for negotiation inside a case.

**What comes next:**
- Market drivers show their source, link and date.
- A metric can be hidden from the ranking with a reason, and restored.

### PRD 05: Value sizing

**The problem.** "How much will this move retention?" is where cases are
won or lost, and where most cases are guessed.

**What is built.**
- **What's at stake:** for each confirmed driver, the model shows the
  break-even, the change that pays back by the company's main goal.
- **Evidence:** Mírdain Bot brings evidence cards (studies, analogues and
  the company's own data), each with its source, strength and
  comparability.
- **The goal:** framed by default as reach × effect, with three values
  per factor. The bot can propose another frame when the default hides a
  real risk. Every goal must cite evidence or carry the PM's written
  reason.
- **Rollout and costs:** the PM sets the rollout. Costs come in three
  kinds: the squad (with Brazilian payroll charges), running costs and
  one-off costs.
- **The case:** the model runs it with and without the feature, as the
  change in net profit, in three scenarios. A scenario beyond a driver's
  plausible range is flagged and needs a reason.
- **A first draft:** when the feature enters this step, the app starts
  the PM's Claude, which drafts the rollout, a goal per driver and the
  costs in place. The PM tweaks any value live and keeps or dismisses the
  draft.

**Why.** Scenarios vary only the feature's bet, never the business. AI is
creative about ideas and evidence, never about numbers.

**What comes next:**
- Every risk names an owner.
- Each cost picks the P&L line it lands on.
- A progress strip shows what's left.
- A driver's range can be edited from where the problem shows up.
- A full run with a real Claude on the current skill.

### PRD 06: Product pitch

**The problem.** The PM has to defend the case to Finance and the CFO in
their language, with the same numbers wherever they look.

**What is built.** A case page in seven beats:
1. the question and the ask;
2. do nothing;
3. how the bet pays;
4. what has to be true;
5. how sure we are;
6. what we considered;
7. the deal.

It prints cleanly to PDF. An Excel workbook comes with it: a summary,
the monthly P&L per scenario, the assumptions with their owners and
reasons, the evidence, and the case on the product's own P&L lines.

The PM freezes a version for approval; later edits don't touch it. The
PM or the Head of Product then adds the frozen version to the company
forecast, where it can be switched on in the company's projections.

**Why.** One story in several formats, all from one frozen source, so
the page, the workbook and the projections never disagree.

**What comes next.**
- A one-screen dashboard at the top of the case page.
- A section for the tech team.
- A standalone HTML file.
- A PowerPoint export in the page's order, stamped with the date it was
  pulled.
- Finance's decision recorded on the frozen version.
- The company-lines sheet by month, with each derived line's formula as
  text.

**The final pitch.** The founder settled the new case page while working
through a wireframe of it, filled in with the demo case's real figures.
Each section is one slide, so the PowerPoint follows the page:

| Slide | Section | What it answers |
|---|---|---|
| 1 | Dashboard | The answer first: the headline, the ask, net profit, payback against the target, the company goals, the scenario curve, and what has to be true |
| 2 | The question and the ask | Who it's for, the need, the value proposition, the ask |
| 3 | Do nothing | Where the product is today, and that standing still is a choice too |
| 4 | How the bet pays | The goal as reach × effect, the costs on their P&L lines, three scenarios and their value |
| 5 | What has to be true | The break-even on the driver's band, against the PM's target |
| 6 | How sure we are | The evidence and its strength |
| 7 | What we considered | The CFO's questions answered, risks with owners, analogues, open gaps |
| 8 | The deal | The ask against the company's goals, the PM's review, the Head of Product's note and Finance's decision. The meeting ends here |
| Appendix | For the tech team | Costs and technical risks, with owners and timing |

Three choices shape it:
- **Answer first.** The dashboard opens the case, carrying the version
  and Finance's decision, so a slide forwarded on its own still says
  where it stands.
- **The baseline before the bet.** Doing nothing comes before the bet,
  because competitors already let customers pay by chat.
- **A meeting that ends on the decision.** The PM presents, the Head of
  Product co-signs the deal with a short note, and the tech detail moves
  to an appendix.

Filling in the real figures showed something the old page hid: even the
optimistic case lands just short of the break-even (98.69% against the
98.72% retention needed), which is why it pays back in month 15, one
month late.

![The final pitch: the dashboard slide](definitions/02-workplan/delivery-report-screens/17-pitch-dashboard.jpg)

![The final pitch: the deal, where the meeting ends](definitions/02-workplan/delivery-report-screens/19-pitch-deal.jpg)

The whole page, top to bottom:
[the full case page](definitions/02-workplan/delivery-report-screens/18-pitch-full.jpg).
It's a design, not yet built. The values in [brackets] are filled in
when the case runs.

### PRD 08: New products

**The problem.** A product that doesn't exist yet has no history to
stand on, so its case is the easiest to wave through and the easiest to
knock down.

**What is built.** A new product starts with its launch case and a
launch plan: its key metrics before it has any figures, each one sourced.
The case runs the same journey from a zero baseline (nothing without the
product, the plan with it). It joins the company forecast and becomes the
product's own P&L. The demo's example is Tarumã Investments, an
investments account inside the app.

**What comes next.** Products earn money in different ways, so Mírdain
Bot will propose each new product's driver tree from the engine's
building blocks. The tree check validates it and the PM accepts it. The
digital account's tree stays as the fallback.

## 4. Mírdain in use: one case from start to finish

This section follows one fictional company, Tarumã, through the whole
platform. It replays the demo script with the demo data, so every person,
company and figure is made up. Three people use Mírdain:
- **Carla Mendes**, Finance: sets the company up, then reads.
- **Rafael Costa**, Head of Product: wrote the company's goals.
- **Ana Souza**, a PM: wants to build Pix payments into Tarumã's in-app
  AI chatbot. Pix is free for customers, so the feature brings no direct
  revenue. She has to defend it on retention.

The screenshots come from the running app. Where Mírdain Bot appears,
its proposals were preloaded, exactly as the demo's fallback does when
Claude isn't connected. Every number on screen comes from the engine.

### Flow 1: A visitor meets the product

The website says what Mírdain does and opens the product with the demo
company.

![The marketing website](definitions/02-workplan/delivery-report-screens/01-website.jpg)

### Flow 2: Finance teaches Mírdain the company

**Carla uploads Tarumã's past statements.** The app reads 552 figures,
from November 2024 to October 2026, and checks them the way an FP&A
analyst would. Every line is filled, the balance sheet balances and the
cash flow ties to cash. One month is flagged: in August 2025, the digital
account's tax on revenue is 19.3% of gross revenue, against a usual
9.65%, and the app asks whether it was booked twice. In step 3 the app
shows what every case will take from the company, each figure with its
cells, and proves it reproduces the past: the model rebuilds the digital
account's revenue in 12 of 12 months, with the largest gap at 0.746%.

![Company setup: the upload, the checks, what the cases take and the replay](definitions/02-workplan/delivery-report-screens/02-setup-checks.jpg)

**Carla signs the profile, and the goals become checkable.** Rafael wrote
the company's intent in plain words: EBITDA break-even by the end of
2027, revenue growing at least 20% a year, and never under 18 months of
runway. Mírdain Bot turned that text into three goals the model can
check, each quoting the words it came from. Carla accepts all three and
marks break-even as the main goal.

![Company setup: Rafael's words and the bot's three proposed goals](definitions/02-workplan/delivery-report-screens/03-setup-goals.jpg)

**The company now has its numbers and its forecast.** Financial
statements show the three statements on one page, split by product.
Company projections show the 36-month pro forma, the cash, and the three
goals checked on it. Without any new feature, all three are met: EBITDA
of R$79.5M in the year to December 2027, revenue growth of 20.9%, and
34.9 months of runway at the tightest point. Partner credit already works
against every goal; the digital account works for all of them.

![Financial statements](definitions/02-workplan/delivery-report-screens/04-statements.jpg)

![Company projections, before any feature](definitions/02-workplan/delivery-report-screens/05-projections.jpg)

### Flow 3: The PM starts from her product

**Ana signs in and opens her product.** All products lists what Tarumã
sells today, and what it doesn't sell yet. The digital account has its
own P&L: two actual years, then three projected ones. Its six metrics
come from Tarumã's figures or from the model: 101,000 new users and
59,376 churned users in October 2026, an NPS of 48, R$22.40 of revenue
per active user, a lifetime value of R$410 and an acquisition cost of
R$53.

![All products](definitions/02-workplan/delivery-report-screens/06-products.jpg)

![The digital account: its own P&L and metrics](definitions/02-workplan/delivery-report-screens/07-product.jpg)

### Flow 4: The brief

**Ana writes rough answers, and the bot says what's missing.** She picks
the two metrics the feature should improve, churned users first and NPS
second, and answers the core questions in a sentence each. The ask is
"a squad of three for six months to build a pilot, then running costs".
She attaches one screen of the chatbot drafting a Pix.

![The brief: the goal metrics, the answers and the ask](definitions/02-workplan/delivery-report-screens/08a-brief.jpg)

Mírdain Bot reads her research files and proposes findings, each with its
page. For example: "31% of chatbot users say they would send a Pix by
chat", from page 14 of the survey. It also raises the gaps it sees. One
is the confirmation screen: the bot can't see that step, and it decides
how many customers drop off before the Pix is sent. Everything the bot
proposes sits in the dashed "suggested" look until Ana adopts it.

![The brief: the bot's findings and the gaps it raised](definitions/02-workplan/delivery-report-screens/08b-brief-bot.jpg)

### Flow 5: Value drivers

**What makes the digital account succeed, and what Pix moves.** Two
tornado charts rank the product's key metrics by how much they move its
contribution margin and its net profit over 36 months. The bot proposes
two hypotheses:
- monthly retention goes up, which helps the result;
- cost to serve per user goes up, which hurts it.

Ana confirms retention. She rejects the cost-to-serve hypothesis,
because the AI and fraud costs it describes go into the feature's own
costs panel, and counting them twice would understate the case. She also
accepts the bot's sourced ranges, such as monthly retention between 97.5%
and 99% for Brazilian digital accounts.

![Value drivers: the two tornado charts and the bot's hypotheses](definitions/02-workplan/delivery-report-screens/09-drivers.jpg)

### Flow 6: Value sizing

**The bot's first take arrives in place, already running the model.**
- **Rollout:** launch in month 4, with all users reached in 6 months.
- **The retention goal, as reach × effect:** 35% of customers use the
  chatbot, 30% of them send Pix by chat, and their retention rises by
  0.7 points. These are the base values; each factor has pessimistic and
  optimistic ones too.
- **The defence:** the goal cites two evidence cards. Tarumã's own data
  shows chatbot users retain 1.4 points a month more, but that's
  observational, so the bot halves it. The survey supports the
  direction, not the size.
- **The band:** it shows where each scenario lands inside the plausible
  range.
- **A suggested target:** 98.57% by month 9.

Ana can change any value before she keeps the draft.

![Value sizing: the first take in place, with the goal, the evidence and the band](definitions/02-workplan/delivery-report-screens/10-sizing.jpg)

**The result, and what has to be true.** Ana keeps the first take,
adopts the evidence and sets the target. The base case adds **R$2.3M of
net profit over 36 months and pays back in month 31**. The company's main
goal asks for month 14, so the case is 17 months late. The break-even
says what would have to be true to be on time: retention rising by at
least 0.22 points across the whole product.

![Value sizing: the result, the break-even and the target](definitions/02-workplan/delivery-report-screens/11a-sizing-result.jpg)

The three scenarios show the full spread:

| | Pessimistic | Base | Optimistic |
|---|---|---|---|
| Payback | Not within 36 months | Month 31 | Month 15 |
| Net profit, 36 months | (R$8.7M) | R$2.3M | R$24M |
| Value (DCF) | (R$6.8M) | R$801.7K | R$15.6M |
| Value (EV/Sales) | R$14.9M | R$61.2M | R$162.1M |

The two valuation methods answer different questions: DCF values the
extra cash the feature brings, EV/Sales the extra revenue at a market
multiple.

![Value sizing: the three scenarios](definitions/02-workplan/delivery-report-screens/11b-sizing-scenarios.jpg)

### Flow 7: The pitch

**The case meets the company's goals.** Pix's base case is added to the
pro forma, goal by goal:
- **EBITDA break-even by 2027:** against. EBITDA falls from R$79.5M to
  R$76.5M in the year to December 2027.
- **Revenue growth:** pro. It rises from 20.9% to 21.1%.
- **Runway:** against. It falls from 34.9 to 34 months.

Mírdain doesn't block the case, but the pitch can't be frozen until Ana
writes her review of each goal it works against. She writes: "We ask for
a pilot first; the squad is the only cost."

![The pitch: the company's goals, before Ana's review](definitions/02-workplan/delivery-report-screens/12-pitch-goals.jpg)

**One story for the CFO.** The case page tells it in seven beats: the
question and the ask, doing nothing, how the bet pays, what has to be
true, how sure we are, what we considered, and the deal. Every number
traces back to a goal, a cost or a piece of evidence. The CFO's hardest
questions are answered on the page ("Pix is free for individuals.
Where's the money?"), next to the risks, the analogues (Nubank, Itaú,
Banco do Brasil) and the gaps still open. The same content downloads as
an Excel workbook.

![The case page: the question, the ask and doing nothing](definitions/02-workplan/delivery-report-screens/13a-case-page.jpg)

![The case page: what has to be true, how sure we are, what we considered](definitions/02-workplan/delivery-report-screens/13b-case-true.jpg)

**Ana freezes version 1 and adds it to the company forecast.** Later
edits don't touch the frozen version. The forecast panel records who
added it and when, and which of the product's P&L lines its money lands
on.

![The case page: the deal, the goals with Ana's review, and the company forecast](definitions/02-workplan/delivery-report-screens/13c-case-deal.jpg)

### Flow 8: The decision, on the company's P&L

**Finance sees the company with both cases switched on.** In Company
projections, Carla switches Pix and Tarumã Investments to their base
case. The goals hold with both:
- **EBITDA:** R$68.3M in the year to December 2027, against R$79.5M
  without them. Still met.
- **Revenue growth:** 21.9%, against 20.9%.
- **Runway:** 33.5 months, against 34.9.

Each feature shows which goals it works for or against. Pix carries
Ana's review. Tarumã Investments shows "Needs review": its pitch was
frozen before Carla accepted the goals, so a goal accepted later still
reaches it.

![Company projections with both cases switched on](definitions/02-workplan/delivery-report-screens/14-projections-on.jpg)

**Pix reaches its last step, Approved.** Every earlier step is done and
readable, and the goal reviews travel with it.

![Pix at its last step](definitions/02-workplan/delivery-report-screens/16-pix-approved.jpg)

### Flow 9: A product that doesn't exist yet

**Tarumã Investments walks the same journey from zero.** It's an
investments account inside the app. With no history, its key metrics
come from a launch plan in which every value is sourced and carries a
confidence level. For example, 15,000 new users a month, from an
analogue: a peer's launch reached 1.5% of its account holders a month.
Its launch case is frozen and in the forecast, and it becomes the
product's own P&L. Contribution goes from a loss of R$8.8M in the first
year to R$29.5M in the third.

![Tarumã Investments: its own P&L and its launch plan](definitions/02-workplan/delivery-report-screens/15-new-product.jpg)

### What the flows show

The PM ends with a case Finance can audit. It is built on the company's
own signed figures and grounded in sourced evidence. It is honest about
what has to be true: Pix pays back in month 31, not by month 14. It is
checked against every company goal, and her review is on record wherever
it works against one. Finance sees two approved initiatives on the
company's P&L, a feature and a new product, and the goals still hold.
Mírdain never said yes or no. The people decided, with the numbers in
front of them.

Two things in these flows are still to come, both in the backlog
(section 9.6): Finance recording its decision on the frozen version, and
the PowerPoint export of the case page. Both belong to the final pitch
the founder settled, shown under PRD 06 in section 3: a dashboard first,
then the case, and a meeting that ends on the deal.

## 5. How the agents are used

### Inside the product: Mírdain Bot

Mírdain Bot is the PM's own Claude, connected to Mírdain through our MCP
server and guided by our Claude skill
(`engineering/codebase/skill/initiative-case/SKILL.md`). **Our code makes
no AI API calls.**

```mermaid
flowchart LR
  PM["PM in the web app"] -->|"enters value sizing"| APP["Mírdain app"]
  APP -->|"starts in the background"| CC["PM's own Claude<br/>(Claude Code) + skill"]
  CC -->|"reads: get_case, get_brief,<br/>get_company_statements…"| MCP["Mírdain MCP server"]
  CC -->|"proposes: propose_evidence,<br/>propose_goal, propose_cost…"| MCP
  MCP --> DB[("Shared SQLite")]
  APP --> DB
  DB -->|"proposals, in the suggested look"| PM
  PM -->|"adopt · adapt · dismiss"| ENG["Tested engine<br/>computes every number"]
```

The MCP server offers 30 tools: 14 read the case and the company, 13
propose, and 3 run the model.

**What the bot does across the journey:**
- **Company setup:** turns the Head of Product's strategy into goals the
  model can check.
- **Brief:** reads the screens and research and finds what's missing.
- **Value drivers:** proposes the drivers a feature moves.
- **Value sizing:** brings sourced evidence, drafts goals, costs and
  targets, and asks the CFO's hardest questions before the CFO does.

**The guardrails:**
- Every proposal lands in an inbox, in a visually distinct "suggested"
  look.
- A proposal becomes an assumption only when a person accepts it and
  becomes its owner, and its source is recorded as an AI suggestion.
- The skill forbids invented studies and requires a source and date for
  every finding.
- The skill reads the feature's current step and uses only that step's
  tools. This rule came from a test in which Claude, asked for driver
  proposals, proposed a case assumption instead.

### To build it: Claude Code as a pair programmer

The founder made every product decision. Claude Code wrote the code and
the tests in small steps, inside the AI-DLC flow, with an approval at
each stage. Two things kept that collaboration on track:
- **A briefing file at the repo root** (`CLAUDE.md`) holds the vision,
  the principles and the code style. It also asks Claude to push back
  when there's a reason: customer evidence, financial correctness, or
  scope against the deadline.
- **Written records:** every product decision is recorded with its
  reason, the open questions are kept apart, and the build tracker
  showed progress step by step.

## 6. Testing and evaluation

- **620 automated tests in 73 files, all passing,** plus a clean type
  check (`npm test` and `npm run typecheck`, run on 2026-12-11). Every
  calculation in the engine has unit tests next to the code it checks.
- **The demo data is an end-to-end test.** `npm run demo` builds Tarumã's
  company, two cases and a frozen pitch through the real services, and
  its own test checks the result.
- **Each stage was tried in the app** by the founder before it was
  called built, and a full dry run of the demo script, with expected
  numbers, closed the build.

Testing changed the product along the way:
- The financial model began as one hard-coded template. It was rebuilt
  as an engine, with a driver tree described as data and checked for
  structure and units before it runs. That is what lets every company,
  and every new product, run on the same tested code.
- The first live test of Claude showed it using the wrong step's tools,
  which led to the step-aware skill.
- Value sizing was redesigned around goals with evidence once it was
  clear the PM needed to defend each number, not just enter it.
- The dry run found one server-side gap: freezing a pitch isn't checked
  against the journey on the server. The screen already blocks it, and
  the fix is in the backlog.
- Taking the screenshots for section 4 found a missing piece of text: the
  title of Mírdain Bot's first-take card showed its translation key
  instead of words. That text has a singular and a plural form, and the
  call never said which number to use. It's fixed, and the tests and
  type check pass.

## 7. Results

The demo runs end to end on the fictional company. Its expected numbers,
all computed by the engine:

| Figure | Value |
|---|---|
| Tarumã's net burn, last three months | R$ 8.18M a month |
| Runway at today's burn | 32.3 months |
| Pix through the chatbot, base case: net profit over 36 months | about R$ 2.27M |
| Pix payback: pessimistic / base / optimistic | not within 36 months / month 31 / month 15 |
| Pix must pay back by (the main goal: EBITDA break-even by December 2027) | month 14 |
| Tarumã Investments (a new product), base case | R$ 19.87M over 36 months, payback in month 24 |

**What this shows:** Mírdain doesn't say "do it". It shows that the Pix
case only pays back in time in its optimistic scenario, and that it
works against two of the company's goals, so the PM must write a review
before freezing it. That is the point of the product: making visible what
has to be true before the money is committed.

## 8. Limitations

- **One founding conversation, no structured interviews yet.** The idea
  came from a Brazilian startup's CFO who needed this work done. The
  interview guide and template exist
  (`definitions/04-research/customer-research/`), but whether other
  companies share the need, and who would pay, is still a hypothesis.
  This is the most important gap for the goal of validating a business.
- **The live bot isn't fully rehearsed.** The demo has a fallback for
  every moment that depends on Claude (pre-seeded proposals), but a full
  run with a real Claude on the current skill hasn't been done.
- **It runs locally only.** Hosting, passwords and public use of the
  name wait for a trademark search (INPI and the Tolkien Estate's marks).
- **The engine has known simplifications:**
  - one monthly retention rate per group;
  - a goal moves the product's average for a driver, rather than
    following feature users as a separate group;
  - a new product reuses the digital account's driver tree;
  - only revenue is replayed against the past statements.
- **Track is out of the demo.** Comparing the frozen case with what
  actually happened is the product's fourth goal, left for after the
  demo on purpose.
- **The demo data is fictional,** shaped by public references and never
  by any real company's figures.

## 9. Handoff: for the team picking this up

This section is written for engineers and a product lead taking Mírdain
from the founder's initial concept to a product. Read it together with
`CLAUDE.md` at the repo root, the always-loaded briefing that sets the
rules below.

### 9.1 The repository

```
CLAUDE.md               The briefing: vision, principles, code style, how we work
definitions/            WHAT we build, for whom, and why
  01-problem-statement/   Problem statement and product vision
  02-workplan/            This report, the PRD review, plans, the build tracker,
                          the record of product decisions and open questions
  03-ideation/            Product-Market Fit Pyramid (layers 1-5), demo scenario
  04-research/            Desk research; customer interview guide and template
  05-prds/                One PRD per stage (01-08) plus the pitch deck storyline
  brand/                  Brand kit: logos (SVG, PNG), colour tokens, Jost font,
                          starter landing page
engineering/            HOW we build it (package.json lives here)
  tech_specs/             plan.md (first prototype), one AI-DLC folder per PRD,
                          decisions.md (technical decisions)
  codebase/               The app (src/, web/), demo data, the Claude skill, docs
  test/                   Test strategy (tests themselves sit next to the code)
  data/                   Local SQLite files (git-ignored, never committed)
```

### 9.2 Architecture

```mermaid
flowchart TB
  subgraph Clients
    WEB["web/ · React + Vite<br/>site (marketing) + app"]
    CL["The PM's Claude<br/>+ skill/initiative-case"]
  end
  API["src/api · Express"]
  MCP["src/mcp · MCP server (30 tools)"]
  AG["src/agent · starts Claude Code<br/>in the background"]
  SVC["src/service · use cases<br/>(one file per area)"]
  MODEL["src/model · the engine<br/>pure, tested, Decimal money"]
  LED["src/ledger · assumptions,<br/>confidence, history"]
  IO["src/io · Excel in/out, zod schemas"]
  ST["src/storage · node:sqlite"]
  DB[("one SQLite file")]
  WEB --> API
  CL --> MCP
  API --> AG
  AG -.-> CL
  API --> SVC
  MCP --> SVC
  SVC --> MODEL
  SVC --> LED
  SVC --> IO
  SVC --> ST
  ST --> DB
```

| Folder (`engineering/codebase/`) | What it holds | Rule |
|---|---|---|
| `src/model/` | The engine. `engine/`: the driver tree as data (`tree.ts`), its structure and unit check (`check-tree.ts`), evaluation (`evaluate.ts`), the standard trees, valuation. `company/`: statements, checks, replay, pro forma, goals. `sizing/`: a feature's case from its goals (`feature-case.ts`, `frame.ts`). Plus break-even, payback, scenarios, freeze | **Pure:** no I/O, no network, no AI, no clock, no randomness. Money only through `decimal.ts`. Every calculation has a test |
| `src/ledger/` | Assumptions with value, unit, source, owner, confidence and history | Changes append; nothing is overwritten |
| `src/domain/` | Shared types: portfolio, journey, brief, drivers, sizing, suggestions, goals, P&L lines | Types only |
| `src/storage/` | SQLite tables and queries, one file per area; `database.ts` creates the schema | Money stored as text |
| `src/service/` | The use cases the API and the MCP server share (brief, cards, sizing, pitch, company setup, forecast…) | Both front doors call the same functions, so the web app and Claude see the same numbers |
| `src/api/` | Express routes (`app.ts`), request checks (`requests.ts`), who is signed in | Thin: checks input, calls a service |
| `src/mcp/` | The MCP server: read tools (`get_*`, `list_*`), proposal tools (`propose_*`), run tools | Claude can only read and propose; acceptance happens in the web app |
| `src/agent/` | `analyst-runner.ts`: starts the PM's Claude Code in the background when a feature enters value sizing | Our code never calls an AI API |
| `src/io/` | Excel import (statements template) and exports (pitch workbook, pro forma), `zod` schemas for outside data | Outside data is `unknown` until checked |
| `src/config/app.ts` | `APP_NAME`, the product's only name constant | Never hard-code the name |
| `web/src/` | React app: `App.tsx`, `router.ts`, `components/` (52 screens and parts), `site/` (marketing website), client-side what-if | No UI text in code |
| `web/locales/` | `en.json`, `pt-BR.json`: every word the user sees | Both files change together (a test checks they match) |
| `skill/initiative-case/SKILL.md` | The method Mírdain Bot follows: which tools at which step, evidence rules | Update with every new MCP tool |
| `demo/` | Builds the fictional Tarumã company through the real services | Fictional data only |
| `docs/` | `connect-claude.md` (MCP setup), `demo-script.md` (the demo, with expected numbers) | |

### 9.3 Getting started

1. **Node 24.** The code runs TypeScript directly and uses `node:sqlite`.
2. From `engineering/`, run `npm install`.
3. Run `npm test` (620 tests) and `npm run typecheck`. Vitest strips
   types without checking them, so the type check is a separate step.
4. `npm run demo` builds `data/demo.sqlite` with Tarumã. Then run
   `npm run api:demo` and `npm run web`. Sign in by picking a name: Ana
   Souza (PM), Rafael Costa (Head of Product) or Carla Mendes (Finance).
5. To connect Claude, run `npm run mcp:demo`, then follow
   `codebase/docs/connect-claude.md`.
6. Walk through `codebase/docs/demo-script.md` once. It's the fastest
   way to learn the product, and it lists the numbers you should see.

### 9.4 The rules that matter (from `CLAUDE.md`)

1. **Only the model produces numbers.** The engine is pure and tested.
   AI, the UI and the API never compute a business figure.
2. **Every assumption can be traced:** value, unit, source, owner,
   confidence and last update, with a history that is never overwritten.
3. **AI suggests, humans decide.** Claude's output lands as proposals; a
   person accepts each one and becomes its owner.
4. **Projected vs actual compares against a frozen version,** never the
   live draft.
5. **Money is never a float:** `decimal.js` through
   `src/model/decimal.ts`, stored as text, rounded half-even only on
   display.
6. **Demo data is fictional.**
7. **Code style:** explicit type annotations everywhere, `function`
   declarations, plain loops over clever chains, no `any`, `interface`
   for object shapes, tests next to the code. English in code and docs;
   the UI in English and Portuguese from the locale files.

### 9.5 How work flows

1. **A product decision** is recorded with its reason in
   `definitions/02-workplan/`; an unanswered one is kept in the open
   decisions.
2. **A PRD** follows `definitions/05-prds/_template.md` (Working
   Backwards): the five customer questions, a press release, an FAQ,
   requirements with priorities and "done when", where each number on
   screen comes from, a cut order, and the demo beat.
3. **A tech spec** follows `engineering/tech_specs/_template/` (AI-DLC):
   an intent folder with inception (the units of work) and construction
   (one folder per unit), plus a state file. Each stage ends with an
   approval.
4. **Build** unit by unit, with tests. Technical decisions go in
   `engineering/tech_specs/decisions.md`.
5. **Tick the build tracker** and update the PRD's status.

### 9.6 Where to start: the backlog

The founder's review of every PRD
(`definitions/02-workplan/prd-review-2026-12-11.md`) sets the next round,
in this order:

| Priority | Work | PRD |
|---|---|---|
| 0 | Customer interviews with PMs, Heads of Product and CFOs, in parallel with everything below. Beyond the problem itself, they should answer what the advantages in 9.7 depend on: which ERP and BI tools the company runs, which sources Finance trusts, whether anyone checks funded initiatives afterwards, and who would pay | — |
| 1 | Run the demo with a real Claude on the current skill (value sizing's first draft, the goals) and fix what breaks | 05 |
| 2 | Company setup from the company's **own** Excel: Mírdain Bot proposes a line-by-line mapping, Finance accepts, the app reads through it; the template stays as the fallback. A company-context MCP tool and a skill rule: read the company first | 02 |
| 3 | Replay down to contribution margin (revenue, taxes on revenue, variable costs) | 02 |
| 4 | The case page: a dashboard on top and a tech section, a standalone HTML file, a PowerPoint export in the same order, and Finance's approval stamp | 06 |
| 5 | One workbook: the past statements followed by the projection; the company-lines sheet by month; each derived line with its formula as text | 02, 06 |
| 6 | Each cost picks its P&L line; risks with owners; a progress strip and range editing in value sizing | 05, 08 |
| 7 | Unit-economics cards, source chips from the mapping, the cohort chart, an editable registration | 01, 02 |
| 8 | Market drivers with sources, hiding a driver with a reason, gaps ranked by driver | 03, 04 |
| 9 | Mírdain Bot proposes a new product's driver tree (the account's tree stays as the fallback) | 08 |
| 10 | A curated library of trusted sources for Mírdain Bot (official, industry, and the company's own licensed research), and evals that compare plain Claude with Mírdain Bot | New PRD |
| 11 | Integrations with the financial and data systems the interviews show customers run, starting with the feed of monthly actuals that Track needs | New PRD |
| Later | Track (frozen vs actuals) and its learning loop, statement updates (re-upload), the tax reform in the engine, passwords, hosting, the analyst inside the web app (needs its own decision) | — |

### 9.7 What makes Mírdain hard to copy

The next round finishes the product. These five advantages are what would
make it a company. Each one still has to be confirmed in customer
interviews.

1. **Track as a learning loop. This is the strongest.** Every frozen case
   records a predicted effect, and every month of actuals records the real
   one. Over a year, the company builds a record of how good its own
   forecasts are: for example, "our retention features deliver about 60%
   of what we projected". Mírdain Bot can then adjust new proposals
   against that record. Across customers, anonymised, the record becomes
   a library of real feature effects. It's data that grows with use, and
   a better AI model can't copy it.
2. **A curated library of trusted sources, measured by evals.** Mírdain
   Bot draws on sources Finance already trusts:
   - official data: Banco Central (the Selic rate, and the Focus survey
     of market expectations), IBGE, Pix statistics;
   - industry bodies: ABECS for cards, Febraban for banking;
   - the company's own licensed research, which it adds when it buys the
     product.

   Evals run the same cases through plain Claude and through Mírdain Bot
   with the library and the company's context, and score them on:
   - whether every citation resolves to a real source;
   - whether any number slipped outside a proposal;
   - whether the bot used the right tools for the step;
   - how often the PM keeps what it proposes.

   That turns "the bot is better" into a measured claim. Running evals
   means calling Claude from our code at development time, never in the
   product, so it needs its own technical decision.
3. **Integration with the systems already in place.** The Excel mapping
   removes most of the friction at setup. Integrations matter most for
   Track: without a feed, actuals are a manual upload every month, which
   is where tools get abandoned. Brazilian scale-ups tend to run Omie,
   Conta Azul, TOTVS, SAP Business One or NetSuite, and keep their
   operating metrics in a data warehouse or BI tool. Which ones to build
   for comes from the interviews.
4. **Brazilian depth, starting with the tax reform.** Brazil's taxes on
   consumption move from PIS/COFINS, ICMS and ISS to CBS and IBS between
   2026 and 2033, so every case with a 36-month horizon crosses the
   transition. An engine that models it correctly, together with
   Brazilian payroll charges and Banco Central rules, fills a gap global
   tools won't close soon.
5. **A system of record for investment decisions.** The tested engine,
   the audit trail, the replay against past statements and the frozen
   versions make Mírdain the place where Finance records and later checks
   what it funded. That puts it inside the budget cycle (budget versus
   actual), so it becomes hard to switch away from. It also points to the
   CFO as the likely buyer.

**A risk to manage.** Mírdain Bot runs inside the user's own Claude.
That keeps our AI cost at zero, but it ties the product to one AI vendor,
which could build something similar. Advantages 1 and 5 are the defence:
they rest on data and on how Finance works, not on the model.

### 9.8 Known debts

- Freezing a pitch is checked in the UI but not on the server.
- The bot's runs live in the API's memory, so a restart forgets them
  (the proposals themselves are stored).
- Some code and MCP tool names still say "lever" and "ideation", the
  stages' old names (now value drivers and value sizing).
- The PRDs carry dated revision boxes on top of their original text; the
  box at the top of each PRD is the current word.

---

## Appendix: hours log

The course planned 45 hours. The project took about **57**.

**How the hours are counted.**
- **Measured days** come from the timestamps of the Claude Code sessions
  on this project: the time from the day's first to its last activity,
  minus any gap of an hour or more with no activity.
- **Estimated days** are the ones whose sessions are no longer on the
  machine (October, and 2026-11-04). They're estimated from what the day
  produced: commits, documents, decisions and code.
- Time spent away from Claude, such as reading, drawing the journey or
  reviewing PRDs alone, isn't counted. That makes these figures a floor.

| Date | Hours | Kind | What was done | Course task |
|---|---|---|---|---|
| 2026-10-17 | 3.0 | estimated | Tools set up. The project's goal, principles and working agreements. First decisions: fictional demo data, actuals by upload, English with Portuguese | Selection and problem definition |
| 2026-10-18 | 4.0 | estimated | Development environment and the TypeScript foundations the build relies on | Implementation |
| 2026-10-19 | 4.5 | estimated | The goal set to validating a business. Target customer, demo company, the evidence layer for assumptions, desk research for a first demo initiative | Research and design |
| 2026-10-21 | 2.0 | estimated | The architecture: a web app plus an MCP server, with its risks | Research and design |
| 2026-10-29 | 8.0 | estimated | The first working prototype (model, ledger, storage, API, web app, MCP server, skill, demo data). The demo initiative changes to Pix through the chatbot, with its desk research | Implementation |
| 2026-11-03 | 3.9 | measured | The project restructured. The product vision, six PRDs from the founder's journey, the demo plan and the workplan | Research and design |
| 2026-11-04 | 5.0 | estimated | PRD 01 and 03 reviewed and revised, the clickable mock, the unit-economics dashboard, the build tracker (11 commits) | Research and design |
| 2026-11-12 | 1.4 | measured | The financial model rebuilt as an engine; the product named; PRDs 01 and 03 approved | Implementation |
| 2026-11-17 | 2.2 | measured | The marketing website and the app's look; Company, Products and Features | Implementation |
| 2026-11-18 | 4.6 | measured | App structure, the brief and the lever map built; roles | Implementation |
| 2026-11-20 | 1.8 | measured | Value ideation built and tested by the founder; scenarios | Testing and iteration |
| 2026-11-30 | 2.6 | measured | The journey revised after use: value drivers and value sizing, the brief's goal metrics | Testing and iteration |
| 2026-12-02 | 5.8 | measured | Value sizing rebuilt around goals with evidence; the pitch; company setup's first slice; the bot started by the app | Implementation |
| 2026-12-03 | 2.5 | measured | Company's tabs redesigned after the founder's review; the pro forma and valuation | Testing and iteration |
| 2026-12-04 | 3.2 | measured | Company goals, the forecast, new products; demo data v2, the demo script and a full dry run | Testing and iteration |
| 2026-12-11 | 2.5 | measured | Every PRD reviewed; this report and its screenshots; a bug review with fixes | Documentation and submission |
| **Total** | **57.0** | | | |

**Against the course's plan:**

| Course task | Planned | Spent |
|---|---|---|
| Project selection and baseline or problem definition | 4 | 3.0 |
| Focused research and project design | 6 | 15.4 |
| Implementation of the extension or new project | 20 | 26.0 |
| Testing, evaluation, and iteration | 10 | 10.1 |
| Documentation, hour log, and final submission | 5 | 2.5 |
| **Total** | **45** | **57.0** |

Research and design took more than twice the plan. The product was shaped
through eight PRDs, written and reviewed before each build.
