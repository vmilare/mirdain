# PRD 01: App structure

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R10 (build, with PRD 02's mapping):** every metric card shows a source
>   chip naming the sheet and cell of the company's own file, through the
>   mapping Finance accepted. A metric the file can't support shows as
>   missing, with the input it needs.
> - **R11 (build):** three unit-economics cards beside the six metrics:
>   contribution margin per user, LTV/CAC and CAC payback in months. Each
>   shows its formula and inputs on click, computed by the model with unit
>   tests.
> - **R12 (build):** the cohort retention chart, one curve per quarter
>   customers joined, from a cohort sheet added to the template and to
>   Tarumã's fictional file.
> - **R13 (cut):** no filters by cohort, region or channel.
> - **R14 (cut):** no platforms. The hierarchy is Company → Product →
>   Feature.
> - **Feature goals (closed):** a feature's goals are the 1 to 3 metrics its
>   brief aims to improve plus the target value sizing sets per driver (PRD
>   05 R25), shown together on the feature's page.
> - **R16:** the journey's last step, "Approved", is Finance's decision
>   recorded on the frozen version (PRD 06 R12).
> - **The analyst** is called Mírdain Bot on screen, built from `APP_NAME`.

- **Status:** built (2026-11-18; approved the same day with the revision box)
- **Feature:** F29 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N6 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** frame for all moments (0-5)
- **Demo plan:** stage 1 in `../02-workplan/demo-plan.md`
- **Mock:** `../02-workplan/mock/case-lab-mock.html` (2026-11-04) · [live link](https://claude.ai/artifact/S12Rnb9ytSsVNXXmjTmwnW)
- **Last updated:** 2026-11-18


> **Revision 2026-11-17: Company, Products and Features.** The founder's
> new structure (decision log, 2026-11-17) changes this PRD as below.
> Where this box and the sections underneath disagree, this box wins until
> the sections are rewritten at re-approval.
>
> | Area | What it holds | Requirements |
> |---|---|---|
> | **Company** | The three financial statements, split by product; cash burn and runway projections; pro forma statements with the products' implementation and their scenarios; financial goals; access management; import and export of financial information | R6 changes; the financial pieces are specified in PRD 02 |
> | **Products** | Existing products with new users, churned users, NPS, revenue per user, lifetime value and overall CAC; hypothetical products; create a new product; implementation, from idea to financial approval | R3, R4, R5 change; new products are specified in PRD 08 |
> | **Features** | Per product, each feature with goals in marketing and operating metrics; hypothetical features; create a new feature; implementation, from idea to financial approval | R4 changes; the founder's draft is still open (open decisions) |
>
> - **R2** becomes three areas: Company, Products and Features. My
>   Settings leaves the main areas: name, language and theme sit at the
>   bottom of the sidebar, as built on 2026-11-17.
> - **R15 (new, must): access management.** One user is the
>   administrator. In Company, the administrator adds and removes users;
>   other users see the list but can't change it. A removed user's past
>   changes keep their name. Done when: Carla (administrator) adds a user
>   and removes them, and Ana (PM) sees no add or remove buttons.
>   **Revised 2026-11-18:** the roles are PM, Head of Product and Finance.
>   The Head of Product does what the administrator did; Finance only reads
>   (decision log). Rafael is Head of Product; Carla is Finance.
> - **R16 (new, must): implementation status.** Every product and feature
>   shows where it is between idea and financial approval: idea → brief →
>   lever map → ideation → pitch → approved by the CFO (recorded by FP&A,
>   since the CFO doesn't log in). Done when: the Pix feature shows its
>   current step and the date it got there.
>   **Revised 2026-11-20:** the journey is the feature page's only menu;
>   a feature moves on only when its step is finished (brief: core
>   answers, bar, justification if it misses; lever map: every proposal
>   decided, one lever linked). Later steps stay locked (decision log).
>   A finished step shows only its decisions (not its screen); going back
>   reopens a step with a reason. The last step is "Approved".
>   **Revised 2026-11-30:** the idea is no longer a step. A feature starts
>   at its brief, whose first panel is the idea as proposed (name, what
>   changes, who proposed it and when): brief → lever map → ideation →
>   pitch → approved (decision log).
>   **Revised 2026-11-30 (later the same day):** no step shows its
>   decisions. A finished step opens its screen read-only, with "Reopen".
>   Claude reads the decisions through the MCP server (`get_decisions`),
>   and "Show all decisions" appears once the feature reaches the pitch
>   (decision log).
> - **Section 8, non-goals:** "roles and permissions" is replaced by "roles
>   beyond PM and Finance" (2026-11-18). Tracking after launch stays out.

---

# Part A: Working backwards

## 1. The five customer questions

| Question                              | Answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who is the customer?                  | Everyone who touches a case at the company: the PM who builds it, the Head of Product who reviews it, and FP&A who checks the numbers. This is what they see when they open the app. The CFO approves the case from the pitch (PRD 06) and doesn't log in.                                                                                                                                                                                                                                                                                   |
| What is their problem or opportunity? | "Help me defend where each number comes from" (N2), and "compare my team's initiatives the same way" (N6). Today a business case is a file that lives in someone's drive. Nobody knows which version is current, who changed a number, or what else the team is proposing for the same product.                                                                                                                                                                        |
| What is the most important benefit?   | **One place where the company, its products and every initiative on them live together, and every change carries the name of the person who made it.**                                                                                                                                                                                                                                                                                                           |
| How do we know what they need?        | **Anecdote.** One conversation with a scale-up CFO, who needed to see how initiatives would hit the P&L, but only after they had been decided. That points more to N3 and Track than to N2/N6. `untested` for app structure. Test: ask PMs who else touched their last case, and where it lives now. |
| What does the experience look like?   | 1. The user logs in with their user and password. 2. **My Products** lists the company's products, each with its unit economics today (active customers, retention by cohort, margin per customer, CAC, predicted LTV) and its features in progress. 3. They add a new product or a new feature on an existing one, which opens that feature's journey (brief, lever map, ideation, pitch). 4. **My Company** shows who the company is, its current projects and its current P&L. 5. **My Settings** holds their name, language, user and password. |

## 2. Press release

**Headline:** Mírdain puts every product bet, and every number behind it, in one place.

**Subheading:** For product and finance teams at Brazilian scale-ups: the
company, its products and every initiative on them, with a name on every
change.

**São Paulo, 2026-12-10.** Mírdain now opens on the company's own products.
Each product shows its key numbers and the initiatives being proposed for
it, and each initiative carries its full journey from first idea to the
pitch for the CFO. Every change is signed by the person who made it.

**The problem.** Business cases live in spreadsheets on someone's laptop.
When the CFO asks who set the churn assumption, or which version is the
latest, nobody is sure. And the Head of Product never sees, side by side,
what each PM is proposing for the same product.

**The solution.** Mírdain organizes the work the way the company is
organized: a company, its products, and the features proposed for each. Each
person logs in, so the app knows who entered, changed or approved each
number.

**Quote from us.** "A number with no name and no source behind it is the
first one a CFO throws out. We wanted every number to have an owner and a
source from the first click."
(imagined), founder.

**How it works.** Log in. Open **My Products**, pick the digital account,
and add the feature you want to propose. The app walks you through the
journey. **My Company** keeps the company's details and current P&L in
one place for everyone.

**Quote from a customer.** "For the first time I can see what the other PMs
are proposing for my product before we all fight for the same squad."
(imagined), a Head of Product at a Brazilian scale-up.

**Get started.** Log in and add your first feature on one of your products.

## 3. FAQ

### Customer FAQ

- **Do I need to set up the company before anything else?** No. A product
  and a feature are enough to start. Company setup (PRD 02) makes the
  numbers fit your company, and the app tells you what it assumed until
  then.
- **Who can see my cases?** Everyone with a login at your company: PMs,
  the Head of Product and FP&A. There are no roles or permissions yet. The
  CFO doesn't log in; they get the case as a pitch (PRD 06).
- **Can an internal platform, like our chatbot, be a product?** No. A
  product is something the company sells, because only then do customers,
  revenue, CAC and LTV mean something. A feature belongs to one product and
  names the platforms it uses: "Pix through the chatbot" sits under the
  digital account and names the AI chatbot. The platform's costs that the
  feature adds, like AI cost per conversation, are cost lines in the
  feature's case.
- **What does a product's dashboard show?** The product's unit economics
  today, in the terms a CFO or an investor uses: how many customers are
  active, how long they stay (retention by cohort), what each one earns and
  costs to serve per month, what it costs to win one (CAC), and what one is
  worth over its life (predicted LTV). From those come LTV/CAC and CAC
  payback. Every number shows where it came from: a cell in your financial
  model, a column in your baseline file, or a calculation by the model. A
  KPI your model can't support isn't hidden: its card says which input is
  missing. If your baseline file is split by cohort, region or acquisition
  channel, you can filter the whole dashboard by them. Below the KPIs are
  the features proposed for the product, each with the KPI it aims to move.
  Details in section 7.
- **Can I move a feature to another product?** Not yet.
- **Where is my data?** On the computer running the app. Nothing is sent
  anywhere else.

### Internal FAQ

- **Why this, and why now?** Every other PRD hangs off this structure. A
  company with products and features is also how the demo audience thinks,
  and it makes the case for a company-wide product, not a one-off tool.
- **What's the riskiest assumption, and how do we test it this week?** That
  more than one person at a company opens the app at all. If only the PM
  uses it, login and products are overhead. Test: ask PMs who else touched
  their last case, and whether the Head of Product and FP&A would log in or
  only read an export.
- **Which tenets are at stake, and how does this respect them?** Tenet 2
  (traceability) gets stronger: the owner of a change is the logged-in
  user. This reverses the 2026-10-17 decision "single user, no login"
  (decision log, 2026-11-03).
- **What's hardest to build, and does it fit the deadline?** Moving from
  "one case" to "company, products, features" touches storage, the API, the
  MCP tools and every screen. Login itself is small; the reshaping is not.
- **What are we choosing not to do?** Roles and permissions, more than one
  company, password recovery, hosting, a CFO login (the CFO gets the
  pitch), dashboards for internal platforms, and company-level efficiency
  metrics (burn multiple, Rule of 40).
- **What would make us cut it?** If the reshaping eats the time for the
  lever map or value ideation, we cut in the order of section 8: the
  product dashboard goes first, and login goes last, falling back to
  today's name picker.
- **Why investor metrics on a product dashboard?** Because the CFO already
  judges the company with them, and a feature's case is more convincing when
  it moves a number the CFO tracks: "+1 point of monthly retention adds
  R$ 14 to each customer's lifetime value" lands; "+1 point of retention"
  doesn't. The LTV and CAC math lives in the model, so the feature's case
  (PRD 04, 05) can reuse it.
- **What's the riskiest assumption in the dashboard?** That a company's
  budget workbook holds what the KPIs need. Most don't: they have totals by
  month, not cohorts, regions or channels, and often no count of new
  customers by channel. That's why the slices come from a separate baseline
  file, and why a missing KPI is shown as a gap. Test: ask FP&A in the first
  CFO conversation where their CAC and cohort numbers live today.

## 4. What success looks like

| When                   | Success looks like                                                 | Target                                                         | How we'll see it         |
| ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------ |
| Demo day               | The audience understands the app is for the whole team, not one PM | At least one question about using it across a team             | Questions after the demo |
| Customer conversations | PMs name other people who'd use it with them                       | 3 of 5 PMs name at least one colleague (Head of Product, FP&A) | Interview notes          |
| CFO conversations      | CFOs recognize the dashboard's KPIs as the ones they already use   | 2 of 3 CFOs                                                    | Interview notes          |
| After the demo         | A company asks to try it with more than one person                 | 1 request                                                      | Follow-ups               |

**Failure looks like:** PMs say they'd use it alone and send the CFO a file.
Then products and login stay, but the effort goes to the pitch exports
(PRD 06), and roles never get built.

---

# Part B: Definition

## 5. User stories

- As a PM, I want to log in with my own user, so that every change I make is
  recorded under my name.
- As a PM, I want to add a feature to an existing product, so that its case
  starts from what we already know about that product.
- As a PM, I want to see the KPIs of my product today, so that I know the
  baseline my feature has to beat.
- As a Head of Product, I want to see unit economics by cohort, region and
  channel, so that I know where the product is healthy and where a feature
  should aim.
- As FP&A, I want every KPI to show its source and definition, so that we
  don't argue about whose CAC is right before discussing the feature.
- As a Head of Product, I want to see every feature proposed for a product,
  so that I can compare them before they compete for the same team.
- As a Head of Product, I want to see the company's current P&L next to
  the cases, so that I judge each case against the business as it is.

## 6. Requirements

| #  | Requirement                                                                                                                  | Priority | Done when                                                                    |
| -- | ---------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------- |
| R1 | Users sign in by picking their name (passwords only if week 5's buffer allows; decision log, 2026-11-12); the app shows who is signed in | must     | A user can sign in, sign out, and can't open a page without signing in       |
| R2 | Three main areas: My Products, My Company, My Settings                                                                       | must     | Each is one click from anywhere in the app                                   |
| R3 | My Products lists products; each can be opened and managed (name, description)                                               | must     | A user can add, rename and open a product                                    |
| R4 | A user can add a new feature to a product, or a new product; a feature opens its journey (brief, lever map, ideation, pitch) | must     | Adding a feature lands on its brief, with the journey steps visible          |
| R5 | Each product has a dashboard of its unit economics today (the KPI catalog in section 7) and its features with their status  | should   | The digital account shows the catalog with Tarumã's numbers and the Pix feature with its current step |
| R6 | My Company shows company info, current projects, the current P&L and the list of internal platforms (used by R14)           | must     | After company setup, all four show; before, each says what's missing         |
| R7 | My Settings: name, language (English / Portuguese); change password once passwords exist                                    | must     | Changing the language changes every label, number and date format            |
| R8 | Every change in the app is recorded under the logged-in user                                                                 | must     | The history of any assumption shows the user's name, not a typed name        |
| R9 | The look follows the vision: calm, one accent color, results always visible, light and dark                                  | must     | Matches the approved mock                                                    |
| R10 | Each KPI card follows the signed company profile: its source chip names the cell or file column; a KPI the profile can't support shows as missing, with the input it needs | should | Tarumã's workbook has no new customers by channel, so paid CAC shows as missing until the baseline file is loaded |
| R11 | Contribution margin, CAC, predicted LTV, LTV/CAC and CAC payback are computed by the model, with unit tests, and each card shows its formula and inputs | should | Tests cover each formula; clicking a card shows the formula with Tarumã's inputs |
| R12 | A cohort retention chart: one curve per cohort, the quarter customers joined the platform | should | The digital account shows four to six quarterly curves |
| R13 | Filter the dashboard by cohort, region and acquisition channel, from the baseline file | could | Choosing cohort 2025-Q1 and Nordeste changes every card and the chart |
| R14 | Only things the company sells are products. A feature belongs to one product and names the internal platforms it uses, picked from a list kept in My Company | should | "Pix through the chatbot" sits under the digital account and names the AI chatbot |

## 7. Where each thing on the screen comes from

| What the screen shows                  | Kind                | From                                                                             |
| -------------------------------------- | ------------------- | -------------------------------------------------------------------------------- |
| User, products, features, company info | entered             | The users                                                                        |
| Product KPI inputs (counts, revenue, costs, spend) | entered | Cells of the signed company profile (PRD 02) or columns of the baseline file |
| Product KPI ratios (margin, CAC, LTV, LTV/CAC, payback) | computed | The model, from those inputs                                          |
| Where each KPI's inputs live, and the company's definition of it | suggested, then entered | The setup agent proposes it; Finance signs it with the profile |
| Current P&L                            | computed            | The company profile (PRD 02) run by the model                                    |
| Feature status (which journey step)    | computed            | Where the feature is in its journey                                              |
| Current projects                       | entered             | My Company                                                                       |
| Internal platforms list                | entered             | My Company, kept by FP&A or the Head of Product                                  |
| The platforms a feature uses           | entered             | The PM, picked from that list                                                    |
| A feature's projected change on the dashboard | computed     | The model, from the feature's case (PRD 04, 05)                                  |

- History is kept for every change, with the user and date.
- Money in BRL, rounded half-even only when shown. Both languages.
- **Terms (pt-BR):** My Products = *Meus produtos*; My Company = *Minha
  empresa*; My Settings = *Minhas configurações*; feature = *funcionalidade*;
  current P&L = *DRE atual*; active customer = *cliente ativo*; cost to
  serve = *custo de servir*; contribution margin = *margem de contribuição*;
  primacy = *principalidade*; cohort = *safra*; internal platform =
  *plataforma interna*.

### The product dashboard (R5, R10 to R13)

**The questions it answers.** The ones an investor asks of any business
line, in this order, following the unit-economics and cohort analysis that
VCs use (a16z's "16 startup metrics" is the common reference; listed
Brazilian digital banks publish the same KPIs every quarter, so they are
also the comps a CFO knows):

1. **Scale and engagement:** is the base growing, and does it use us?
2. **Retention:** do customers stay, and are newer cohorts better or worse?
3. **Monetization and cost to serve:** what does one active customer earn
   and cost each month?
4. **Unit economics:** is a new customer worth what we pay to win one?

Company-level efficiency metrics (burn multiple, Rule of 40, runway) belong
in My Company, not here, and are not in this PRD. Market size belongs to the
brief (PRD 03).

**The KPI catalog.** Tarumã's values are fictional and illustrative, a
target for the Tarumã workbook (demo data v2); the shipped values come from
that workbook through the model.

| KPI | Question | Definition | Inputs from | Tarumã (illustrative) |
|---|---|---|---|---|
| Active customers | 1 | Accounts with at least one transaction in the last 30 days (or the company's own definition, signed at setup) | Workbook | 1.5 M of 2.4 M accounts |
| Activity rate | 1 | Active customers ÷ total accounts | Workbook | 62% |
| Primacy rate | 1 | Share of active customers whose main income lands in the account | Baseline file | 18% |
| Monthly retention, by cohort | 2 | 1 − (customers lost in the month ÷ active at its start), per cohort (the quarter the customer opened their account) | Baseline file | 97.5% (2.5% churn) |
| Revenue per active customer (ARPAC), by line | 3 | Each revenue line ÷ average active customers, per month | Workbook P&L and drivers | R$ 8.40: float 3.90, interchange 3.10, partner credit 0.90, other 0.50 |
| Cost to serve per active customer | 3 | Processing, support (human and AI), cloud and fraud losses ÷ average active customers, per month | Workbook P&L | R$ 3.20 |
| Contribution margin per active customer | 3 | ARPAC − revenue taxes − cost to serve | Computed | R$ 4.50 (54% of revenue) |
| CAC, fully loaded, blended and paid | 4 | (Media spend + onboarding cost: KYC check, card issuing) ÷ new active customers. Paid CAC uses paid channels' spend and customers only | Workbook (spend), baseline file (new customers by channel) | Blended R$ 54, paid R$ 122 |
| Predicted LTV | 4 | See below | Computed | R$ 91 |
| LTV/CAC | 4 | Predicted LTV ÷ CAC. A common VC rule of thumb wants 3 or more | Computed | Blended 1.7, paid 0.7 |
| CAC payback | 4 | CAC ÷ monthly contribution margin per active customer (the usual convention, which ignores churn) | Computed | Blended 12 months; paid 27 months by this formula. Counting churn, paid customers never pay back: their LTV (R$ 84, with their lower retention) is below their CAC (R$ 122) |

**The story these numbers tell**, written as card titles (demo plan, "an
analyst's deck, not a dashboard"): "Each active customer earns R$ 4.50 a
month after the cost to serve them." "The average customer pays back in a
year; a paid one never does." "Each point of monthly retention adds R$ 14 to a
customer's lifetime value." The last card is the bridge to the Pix feature,
a defensive bet on retention.

**How the dashboard follows what the setup agent read.** The dashboard is
not a fixed screen. It shows the company as the signed profile describes it:

1. At setup (PRD 02, R9), the agent maps each KPI in the catalog to the
   workbook: which cells hold its inputs, and how the company defines it
   (for example, "active" as a transaction in 30 days, not a login in 90).
   It proposes; Finance signs the map with the rest of the profile.
2. Each card is in one of three states, and they look different: **from
   your model** (source chip with sheet and cell, signed by whom), **from
   your baseline file** (file, column and date), or **missing** (which input
   is absent and where it could come from, for example "marketing spend is
   in the P&L, but new customers by channel isn't in the workbook: add it to
   the baseline file"). A gap is a finding for Finance, so it's shown.
3. The agent never computes a KPI. It only says where the inputs live. The
   model computes every ratio (tenet 1).
4. Before setup, the cards use the standard template's definitions and say
   so.

**Predicted LTV, defined.** The model computes the sum, over a horizon
of H months, of the monthly contribution margin per active customer, times
the share of customers still active, discounted:

```
LTV = sum for t = 0 .. H−1 of  CM × r^t ÷ (1 + d)^t
```

- **CM:** contribution margin per active customer per month (not revenue).
- **r:** monthly retention of the slice being viewed. One rate per group,
  per the decision of 2026-10-29. A curve shaped by cohort age comes later.
- **d:** monthly discount rate. Default: the company's cost of capital.
  Tarumã: 1.2% a month.
- **H:** horizon. Default: 36 months.

Finance can change both d and H at setup (PRD 02, R9). They are signed
with the profile, and every product's LTV uses them.

Why this and not "revenue per customer ÷ churn": that shortcut counts
revenue instead of margin, assumes customers forever and ignores the time
value of money. For Tarumã it gives R$ 336, 3.7 times the R$ 91 above, and a
CFO who notices stops trusting every other number. LTV's confidence is the
lowest of its inputs; cohorts with less than six months of data are flagged
as extrapolated.

**Filters (R13).** By cohort (the quarter customers joined the
platform, i.e. opened their account), region (the five
macro-regions) and acquisition channel (organic, paid, referral). They need
a baseline file with one row per month × cohort × region × channel: active
and new customers, revenue by line, cost to serve and spend. Rows are
aggregates, never individual customers, which keeps the file small and keeps
personal data out (LGPD). A filter re-runs the same model on the slice; it
never changes the baseline. A slice with fewer than 1,000 active customers
shows a "small sample" warning. Without a baseline file, the filters are
hidden and a note says what file would turn them on.

**Features on the product.** Below the KPIs, each feature shows its journey
step and the KPI it aims to move (from its lever map, PRD 04). Once its case
has numbers, it also shows the projected change, for example "Pix through
the chatbot: +X points of retention among feature users, +R$ Y of LTV each".
Before that, "not modeled yet".

## 8. Out of scope and cut order

- **Not in this PRD:** roles and permissions, more than one company,
  password recovery, single sign-on, hosting, moving features between
  products, a portfolio comparison screen (F8), dashboards for internal
  platforms, a CFO login.
- **If late, cut in this order:** the platforms a feature uses (R14) →
  dashboard filters (R13) → cohort chart
  (R12) → the KPI map from the profile (R10; cards show the standard
  template's definitions) → the rest of the product dashboard (R5, R11) →
  current projects in My Company → login (R1, fall back to today's name
  picker, keeping R8 with the chosen name). If R5 goes, R11's formulas still
  get built when PRD 04 or 05 needs LTV.

## 9. In the demo

- **Script beat:** in two parts, around company setup (PRD 02).
  - **Before setup (the opening).** "This is Tarumã's workspace." Log in
    as Ana Souza (PM) and open My Products → Digital account. The cards
    say "standard template", and paid CAC shows as missing.
  - **Setup.** FP&A teaches the app how Tarumã counts (PRD 02's beat).
  - **After setup.** Back on the digital account, the cards now show
    Tarumã's cells, "signed by FP&A". Read two finding cards: "the average
    customer pays back in a year; a paid one never does" and "each point of
    retention adds R$ 14 to a customer's lifetime value". Click one to
    show its source cell and formula. On the cohort chart, point at the
    newest cohort's curve sitting below the older ones. Then add the
    feature "Pix through the chatbot": a retention bet, aimed at the card
    the audience just saw.
- **What the audience sees:** the same dashboard before and after the app
  learns the company, then a feature being born, aimed at a number the
  CFO tracks.
- **If Claude, MCP or the web search fails:** nothing here depends on them.

## 10. Open questions

- **To validate, not open:** the KPI catalog in section 7 stays as proposed
  for the demo (2026-11-04). In the first CFO and PM conversations, check
  which KPIs they actually look at and how their company defines "active"
  and CAC.

## Change log

- 2026-11-03: first draft, from the founder's journey diagram.
- 2026-11-04: the product dashboard becomes a unit-economics view (KPI
  catalog, predicted LTV, CAC, cohort chart, filters) that follows the
  signed company profile; R10 to R13 added; cut order and demo beat
  updated.
- 2026-11-04: open questions answered (decision log, 2026-11-04): only
  sold things are products and features name the platforms they use (R14);
  Finance sets the LTV horizon and discount rate; the CFO doesn't log in
  and gets the pitch. The KPI catalog stays, to validate in interviews.
- 2026-11-04: review fixes: the internal FAQ's cut order matches section
  8, new non-goals, a success target for the dashboard, the platforms list
  in My Company (R6) and its sources in section 7. Evidence level stated;
  press release headline and quote tightened; the demo beat becomes a
  before-and-after around company setup.
- 2026-11-04: mock built. Payback wording fixed: "the average customer"
  pays back in a year (not "organic"), and paid customers pay back in 27
  months by the usual formula but never once churn is counted.
- 2026-11-12: approved by the founder, with the mock. Next: the tech
  spec (`engineering/tech_specs/261105-app-structure/`).
- 2026-11-12: sign-in by name picker for now; passwords last (R1, R7).
  The look moves to white and ruby, after Attio (decision log).
- 2026-11-17: the founder's new structure: Company, Products and Features
  (revision box at the top). New R15 (an administrator manages access) and
  R16 (implementation status, from idea to financial approval). Back to
  review until the sections are rewritten. The look from the approved mock
  is in the app.
- 2026-11-18: approved by the founder, with the revision box as the source
  where it disagrees with the sections below. Tech spec:
  `engineering/tech_specs/261118-app-structure/`.
- 2026-11-18: built, units U1 to U7 (`engineering/tech_specs/261118-app-structure/`):
  company, products and features; users with an administrator (R15);
  implementation status (R16); the six product metrics computed by the
  model. Margin has no revenue taxes until company setup. Not built, as
  planned: R10 to R14 (KPI map from the profile, cohort chart, filters,
  platforms) and feature goals.
- 2026-11-18: the shell follows the founder's three tabs with subtabs
  (decision log, 2026-11-18): Company, Products and Features as a tree in
  the sidebar; unbuilt subtabs show what they will hold. Features got their
  own tab, with All features, New feature and an Implementation board.
- 2026-12-04: Features › All features in two blocks, In analysis and
  Analyzed, each grouped by product (decision log, 2026-12-04). Features ›
  Hypothetical and Features › Goals removed.
- 2026-12-04: Products › Existing and Hypothetical became All products,
  like Features (decision log, 2026-12-04).
- 2026-12-11: the founder's review: the box at the top (decision log).
