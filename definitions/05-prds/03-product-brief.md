# PRD 03: Product brief

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R8 (build):** before value drivers, gaps stay in the order they were
>   raised. Once drivers exist (the brief reopened, the pitch's closed
>   gaps), they're ranked by the driver each one touches, with the driver
>   named.
> - **R3:** the bar is no longer a core question (removed 2026-12-04); the
>   company's goals judge the case.
> - **The analyst** is called Mírdain Bot on screen.

- **Status:** approved (2026-11-12)
- **Feature:** F26 in `../03-ideation/4-feature-set.md`
- **Serves need:** N1, N3, N8 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 1 brief
- **Demo plan:** stage 3 in `../02-workplan/demo-plan.md`
- **Mock:** `../02-workplan/mock/case-lab-mock.html` (2026-11-04) · [live link](https://claude.ai/artifact/S12Rnb9ytSsVNXXmjTmwnW)
- **Last updated:** 2026-11-04

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | A PM at a Brazilian scale-up who owns a change to an existing product. They have an idea and a doubt, and they need resources for it, usually with a budget cycle or a CFO meeting coming up. This is the first thing they do for a new feature. |
| What is their problem or opportunity? | "Is my idea worth pursuing, before I ask for anything?" (N1), and "Show me how my initiative becomes P&L lines, correctly" (N3). Today they start from a blank spreadsheet or a chatbot conversation. They know the product but not what Finance needs, so they don't know where to begin, and what they tell a chatbot isn't kept anywhere they can build on. |
| What is the most important benefit? | **They start the case from what they already know, in a few minutes, and the app tells them what's still missing and why it matters.** |
| How do we know what they need? | **Guess.** The question-first entry point was the founder's call, tried on the Pix case in a conversation with Claude (decision log, 2026-10-29). No PM has seen or used a brief yet. N1, N3 and N8 are `untested`. Test: "does the brief feel like homework?", and what the PM had on hand the last time they built a case. |
| What does the experience look like? | 1. On a product, the PM registers a new feature: its name and one sentence on what changes. 2. The brief opens with what the app already knows (the company, the product's KPIs, research uploaded before), so they don't retype it. 3. They answer the core in short fields: customer, need, value proposition, the ask and the bar. 4. They attach what exists: screens, a survey, a data memo. Or they skip it. 5. The app compiles everything and shows **what's still missing, ranked by how much it would change the result**. |

## 2. Press release

**Headline:** Mírdain turns a PM's idea into the start of a business case in minutes.

**Subheading:** For PMs at Brazilian scale-ups: say what you want to change,
attach what you have, and Mírdain tells you what's missing.

**São Paulo, 2026-12-10.** Mírdain's product brief lets a PM start a case
from a few short answers and the files they already have. It builds on what
the company already told Mírdain, and it ranks the information still
missing by how much it would change the answer.

**The problem.** A PM with a good idea faces a blank spreadsheet and a CFO
who speaks a different language. They don't know which numbers matter, so
they either spend a week on a model or show up with a slide and a guess.

**The solution.** The brief asks only what a CFO will need, in the PM's
words: who the change is for, what problem it solves, why it beats the
alternatives, what it costs and what it must earn back. Everything else
can come later. Mírdain reads what's attached, fills in what the company
already knows, and lists the gaps worth closing first.

**Quote from us.** "PMs don't lack ideas; they lack a starting point Finance
respects. The brief is that starting point, and it takes minutes."
(imagined), founder.

**How it works.** Open your product, add a feature, answer the short
questions, attach what you have. The brief shows what it understood and
what's missing, and the next step, the lever map, is ready.

**Quote from a customer.** "I wrote five sentences and dropped in our survey.
It told me the one number I didn't have was the one the case depends on."
(imagined), a PM at a Brazilian scale-up.

**Get started.** Add a feature to one of your products.

## 3. FAQ

### Customer FAQ

- **Do I have to fill in everything before I see a result?** No. The core
  is five short answers, and rough ones are fine: "one squad, about six
  months" is a valid ask. The screens and research are optional.
- **How many screens should I attach?** As few as you can; one is a good
  start. The analyst looks at what you attached and asks for another
  screen only when a step it can't see would change an assumption in the
  case, and it says which step and why ("show the confirmation step: it
  decides how many customers drop off"). If that screen doesn't exist yet,
  say so: the analyst assumes the step and labels it.
- **Why are the ask and the bar required?** Without what it costs there's no
  net impact to compute, and without what it must earn back there's nothing
  to test it against. If you're not sure about the bar, write what you think
  it is; the app labels it your estimate.
- **Where does the bar come from? Can I change it?** From the company's
  goals, which Finance entered at setup. It's the perimeter every feature
  is judged against, so you can't change it on your own. You can ask for an
  exception with a reason ("an 18-month payback, not 12, because…"); it
  applies only once FP&A approves it, and the pitch shows both bars and
  who approved. Before setup, you type the bar and it's labeled your
  estimate.
- **What do I do when I don't have the data?** Skip it. The app goes on,
  says what it assumed, and suggests how to get the data that matters most.
- **What does the AI see, and can it change my brief?** It reads your
  answers and attachments in your own Claude. It can suggest additions; it
  never changes your brief without you.
- **Do I retype the company's information?** No. What company setup and the
  product already hold appears in the brief, read-only.

### Internal FAQ

- **Why this, and why now?** It's the first minute of the demo and of every
  real use. The skill today asks everything in chat; the brief keeps it.
- **What's the riskiest assumption, and how do we test it this week?** That
  PMs will answer even five questions before seeing a number. Test: show the
  mock and time how long a PM takes, and where they stop.
- **Which tenets are at stake, and how does this respect them?** Tenet 2:
  brief answers are kept with history, and each later lever points back to
  the answer or file it came from. Tenet 3: what the app extracts from
  attachments is suggested until the PM accepts it.
- **What's hardest to build, and does it fit the deadline?** Ranking the
  gaps "by how much they'd change the result" needs the lever map's ranking
  (PRD 04). Until then, the gaps are listed in a fixed order. Smaller risk:
  for R9, our MCP server has to hand the screen images to the PM's Claude.
  MCP can return images in a tool result; we try it early, in the spec.
- **What are we choosing not to do?** Reading Figma files directly; a long
  guided discovery course.
- **What would make us cut it?** Nothing; it's a must. Its "should" parts
  can be cut (section 8).

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience sees a case start from five sentences and three files | Brief done live in under 2 minutes | Demo run |
| Customer conversations | PMs fill the core brief without help | 4 of 5 PMs finish the core in under 10 minutes | Watching them use the mock or the app |
| After the demo | A PM wants to brief a real initiative | 1 PM asks to try it on their own idea | Follow-ups |

**Failure looks like:** PMs stop halfway, or ask "why do you need this?" on
most fields. Then the brief shrinks to the one sentence and the ask, and the
rest moves into questions the analyst asks later.

---

# Part B: Definition

## 5. User stories

- As a PM, I want to register a feature on an existing product in one
  sentence, so that I can start before I have all the answers.
- As a PM, I want the brief to show what the company and the product already
  know, so that I don't retype it.
- As a PM, I want to answer short questions about customer, need, value,
  cost and the bar, so that the case starts in Finance's terms.
- As a PM, I want to attach screens and research I already have, so that the
  case uses them as evidence.
- As a PM, I want to see what's missing and why it matters, so that I know
  what to find out next.
- As a PM, I want to know quickly whether an idea is worth my time, so that
  I invest in it or pivot before spending weeks on it.
- As a PM, I want to know whether this feature was done elsewhere, how, and
  with what results, so that I learn from it. (Served by the analyst's
  market scan and analogues, PRD 04 and 05.)
- As a PM, I want to see how the feature could improve my product and its
  financials, from reliable sources I can check, so that I trust what the
  AI brings. (Every finding shows its source and the PM accepts it; the AI
  never produces a number. PRD 05.)
- As a PM, I want the brief and each iteration to be simple and complete,
  with only the information relevant to my ask, so that I'm not buried in
  detail.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | Register a feature on a product: name and one sentence on what changes | must | The feature appears on its product with the brief open |
| R2 | The brief shows, read-only, what's known from company setup and the product, including the product dashboard's KPIs (PRD 01, section 7) with their source chips | must | Tarumã's company data and the digital account's KPIs appear without typing; before setup, they say "standard template" |
| R3 | Core questions: target customer, need, value proposition, the ask (team, time, budget, one-off costs), the bar (payback, budget cap, goals) | must | All five can be saved with short or rough answers; before setup, the bar can be marked "my estimate" |
| R10 | The bar comes from the company goals and is the perimeter every feature is judged against. **Revised 2026-11-18:** the Head of Product enters it, as the goal Finance set; there are no exceptions and no approvals. When the model says the case misses the bar, the PM writes why it's still worth doing; the justification keeps its history and the pitch (PRD 06) shows it beside the bar | must | Tarumã's brief opens with the company's payback bar, read-only for the PM; the brief says the base case misses it and asks the PM why it's still worth doing |
| R4 | Optional parts: the change (one or more screen images in order, each with an optional caption, or a description) and research (files), each shown as "not provided, the analyst will assume" until filled | must | Skipping both still lets the PM move on to the lever map |
| R5 | Attachments are read and what they contain is proposed as evidence, waiting for the PM | must | The demo survey produces proposed findings with page references |
| R6 | Brief answers keep their history | must | Editing an answer shows the old one with user and date |
| R7 | A "what's missing" list: each gap, why it matters, and the suggested way to fill it | should | The Tarumã brief shows at least three gaps, the top one being the retention evidence |
| R7b | **Revised 2026-11-18.** A gap says what's missing, why it matters and the assumption it would change, never who to ask or where to look: that's the PM's job. Closing a gap records the analysis: "apply to the case" makes a new revision of the assumption with the finding as its evidence (the model reruns), "close with a note" records what was found in words; nothing closes without saying what was found. The pitch cites these analyses (PRD 06, R10) | must | Applying a quote to the security one-off cost changes the case, attaches the evidence and shows "before → after" on the closed gap |
| R8 | The gaps are ranked by how much they'd change the result | could | The order matches the lever ranking of PRD 04 |
| R9 | The analyst judges whether the screens attached make the feature clear enough for the case, keeping the number of screens to a minimum. It asks for another screen only when a step it can't see would change an assumption, names that step and the assumption, and asks for one screen at a time. The PM can answer "not designed yet", and the step is then assumed and labeled. The request is a gap in the "what's missing" list (R7) | should | With one screen of the Tarumã chatbot drafting a Pix, the analyst asks for exactly one more: the confirmation step, tied to adoption. With both attached, it asks for none |
| R11 | **Added 2026-11-30.** What the feature aims to improve: on the product's metric cards (R2), the PM picks 1 to 3 metrics, most important first. The choice keeps its history and is the first thing the brief checks; Claude reads it to propose lever links | must | Ana clicks Churned users, then NPS, on the Pix brief; they show ① and ②, and the brief can't be finished with none |
| R12 | **Added 2026-11-30.** The brief ends with two optional panels: the evidence that this is needed (files, with the analyst's findings) and the risks the PM already sees. The PM adds a risk with what could go wrong and the facts behind the concern; the analyst's gaps (R7) are proposed risks. Each risk closes with what was found (R7b) | should | Ana adds "Trust in a Pix sent by chat" with why it concerns her, and closes it with a note; the brief finishes with no risks too |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| Feature name, one-sentence change, core answers | entered | The PM |
| Company and product data | entered | Company setup (PRD 02) and the product |
| Product KPIs | entered or computed | PRD 01's dashboard: inputs from the signed profile or baseline file, ratios from the model |
| The bar | entered | The company goals (PRD 02); an exception only once FP&A approves the PM's request |
| Attachments | entered | The PM's files |
| Findings from attachments | suggested | The analyst (Claude), with document and page |
| What's missing, and why | suggested | The analyst |
| A request for another screen, with the step and the assumption it affects | suggested | The analyst, from the screens attached (R9) |
| Ranking of what's missing | computed | The lever ranking (PRD 04) |

- History is kept for every answer. Both languages.
- **Terms (pt-BR):** brief = *briefing*; the ask = *o pedido*; the bar =
  *a régua* (payback exigido); what's missing = *o que falta*; the change
  = *a mudança*; screen = *tela*; not designed yet = *ainda não
  desenhada*; exception to the bar = *exceção à régua*.

## 8. Out of scope and cut order

- **Not in this PRD:** reading Figma directly, video or audio, a guided
  discovery course, the brief for a new product with no baseline.
- **If late, cut in this order:** ranked gaps (R8) → the analyst's screen
  request (R9, the PM attaches what they choose) → the "what's missing"
  list (R7, the analyst says it in Claude instead).

## 9. In the demo

- **Script beat:** after company setup. Ana adds "Pix through the chatbot"
  to the digital account, answers the five core questions, attaches one
  screen of the chatbot drafting a Pix, and the survey. The analyst asks
  for one more screen, the confirmation step, because it decides how many
  customers drop off before the Pix is sent. Ana attaches it, and the
  request leaves the "what's missing" list.
- **What the audience sees:** company data already filled in, short answers,
  files attached, and a list of what's still missing.
- **If Claude, MCP or the web search fails:** the brief itself works without
  Claude. Findings from attachments, and the request for the confirmation
  screen, are pre-loaded as proposals.

## 10. Open questions

- None left. The bar was answered on 2026-11-04 (R10).

## Change log

- 2026-11-03: first draft (section 1, as `01-brief.md`).
- 2026-11-03: renumbered 03, after the founder's six-stage journey; adds
  "compile what's known" and "what's missing"; rest of Part A and Part B
  written.
- 2026-11-04: "the change" is one or more screens in order, as few as
  possible; the analyst asks for another screen only when a step it can't
  see would change an assumption (R9).
- 2026-11-04: review: the bar starts from the company goals (R10); R2 and sources follow PRD 01's dashboard; R9
  in the fallback and cut order; MCP image risk; pt-BR terms.
- 2026-11-04: restored after an editor saved an old copy over the file.
  Added the founder's four user stories. The bar is the company's
  perimeter: the PM can't change it alone; an exception needs FP&A's
  approval (R10, founder's answer).
- 2026-11-12: approved by the founder, with the mock. Next: the tech
  spec, due Wed 11-18.
- 2026-11-18: R10 revised (decision log): no exception requests to Finance;
  the PM justifies a missed bar. Finance only reads; the Head of Product
  enters the bar.
- 2026-11-18: R7b: gaps don't say who to ask; closing one records the analysis and can apply it to the case (decision log).
- 2026-12-04: R10 (the bar) removed, with the justification answer and
  the PM's estimate (decision log, 2026-12-04). The company's goals judge
  a case (PRD 02, R2); its payback target is the main goal's month.
- 2026-12-11: the founder's review: the box at the top (decision log).
