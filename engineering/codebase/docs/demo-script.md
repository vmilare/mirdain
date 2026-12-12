# Demo script v2: Tarumã, from its statements to a case the CFO can audit (about 15 minutes)

What to run, say and click, from the marketing website to the decision in
Company projections. Everything shown is fictional (core principle 6).
The story: `definitions/03-ideation/demo-scenario.md`. What the demo must
prove: `definitions/02-workplan/demo-plan.md`, section 1. Written on
2026-12-04 for rehearsal 1 (build tracker, "Demo ready"); the first
prototype's script is in git up to commit e5c2c9c.

The four things the audience should leave believing, and where each lands:

| Belief | Acts |
|---|---|
| "It learns our company." | 1 |
| "I'd start here instead of a spreadsheet." | 2 |
| "It thinks with me." | 2, 3 |
| "The CFO can't knock it down." | 4, 5 |

## Before the audience arrives (10 minutes)

1. From `engineering/`: `npm run demo`. It writes a fresh
   `data/demo.sqlite` and the fictional statements,
   `data/taruma-statements.xlsx`. For a run without Claude, use
   `npm run demo -- --fallback`. It preloads everything Claude would
   propose (see "If something fails").
2. Terminal 1: `npm run api:demo`. Terminal 2: `npm run web`.
3. Claude Desktop or Code: the MCP server points at
   `engineering/data/demo.sqlite` and the `initiative-case` skill is installed
   (`docs/connect-claude.md`). Ask *"list my cases"* once to warm it up.
   Claude Code must be on this computer for "Mírdain's first take" in value
   sizing.
4. Browser at <http://localhost:5173>. Have `engineering/data/taruma-statements.xlsx`
   and the files in `demo/research/` and `demo/screens/` ready to attach.
5. Pick the language the audience prefers (the sidebar). The run below is in
   English; the screens are the same in Portuguese.

What's already there: Tarumã's three users (Rafael Costa, Head of Product;
Ana Souza, PM; Carla Mendes, Finance) and two products sold today, Digital
account and Partner credit, with 12 months of figures. Rafael's goals are
there in his own words, waiting to be turned into checkable goals. The Pix
feature has its brief open. **Tarumã Investments**, a product not sold
yet, already went through its whole journey with Ana. Its launch case is
frozen and in the company forecast.

## The run

### Act 1: It learns our company (0:00 to 3:30)

| # | Time | Say | Do |
|---|---|---|---|
| 1 | 0:00 | "PMs defend initiatives in a spreadsheet and a chat window. The CFO doesn't trust either. Mírdain turns an idea into a P&L case the CFO can audit." | The website: the hero, then **Access the product**. |
| 2 | 0:40 | "First, Finance teaches it the company, once." | Sign in as **Carla Mendes** (Finance). **Company › Company setup** → step 1: upload `taruma-statements.xlsx`. |
| 3 | 1:10 | "It checks the file the way an FP&A analyst would." | Step 2, the checks: the **planted month** whose tax on revenue strays from the usual rate is flagged. The balance sheet balances and the cash flow ties to cash. |
| 4 | 1:40 | "It proves it reproduces the company before anyone uses it." | Step 3, what the cases take: each figure with the cells it comes from, and the replay of past revenue. Step 4: **Sign**. |
| 5 | 2:20 | "The Head of Product wrote the goals in plain words. The analyst turns them into goals the model can check, and Finance decides." | Step 5: Rafael's text. In Claude: *"Read Tarumã's goals and propose the checkable ones."* Three goals land: EBITDA break-even by 2027, revenue +20% a year, never under 18 months of runway. Accept the three as Carla; the first is the main goal. |
| 6 | 3:00 | "Now the company has a forecast: statements, runway, and what it's worth." | **Company › Financial statements** (the three on one page, split by product). Then **Company projections**: 32 months of runway at today's burn, and the pro forma. |

### Act 2: I'd start here instead of a spreadsheet (3:30 to 6:30)

| # | Time | Say | Do |
|---|---|---|---|
| 7 | 3:30 | "Ana is a PM. Nubank, Itaú and BB already let you pay by chat. She has to defend building Pix into Tarumã's chatbot. Pix is free: no direct revenue." | Sign out, sign in as **Ana Souza**. **Products › All products**: Digital account (its own P&L for the last 12 months) and, under *Not sold yet*, Tarumã Investments. |
| 8 | 4:10 | "She starts with a short brief, and rough answers are fine." | **Features › All features** → *Pix through the chatbot* → the brief. Fill the core answers (customer, need, value proposition, the ask) and pick what it aims to improve (churned users). Attach the chatbot screen from `demo/screens/`. |
| 9 | 5:00 | "Her own Claude reads the brief and says what's missing." | In Claude: *"Read the Pix brief and tell me what's missing."* The gaps and findings land in "what's still missing", with the survey's pages. Close one gap. |
| 10 | 5:40 | "Then: what makes this product succeed?" | Finish the brief → **Value drivers**: the two tornado charts. Retention is the widest bar, by far. Confirm the hypothesis *monthly retention, up*. The model says it helps the result. |

### Act 3: It thinks with me (6:30 to 10:00)

| # | Time | Say | Do |
|---|---|---|---|
| 11 | 6:30 | "How much does Pix move retention? Mírdain brings evidence, and every idea shows its effect before she keeps it." | Finish value drivers → **Value sizing**. "Mírdain's first take" runs in the background (Claude Code). Its proposals land: rollout, the goal as reach × effect citing the evidence cards, the squad cost. |
| 12 | 7:30 | "AI is creative about ideas, never about numbers." | Adopt the goal; the band shows where the three scenarios land. Type a different reach and watch the numbers move live. Keep a value with its reason. |
| 13 | 8:30 | "It never says yes or no. It says what has to be true." | The break-even: the change in retention that pays back by the main goal's month. Base case: about **R$ 2.3M** of net profit over 36 months, payback in **month 31**, against a target of **month 14** (EBITDA break-even by 2027). |
| 14 | 9:20 | "And it won't let a case that works against the company's goals slip through." | Finish value sizing → **Pitch**. Pix works against *EBITDA break-even by 2027* and the runway goal. Ana has to write her review before freezing. Write: *"We ask for a pilot first; the squad is the only cost."* |

### Act 4: The CFO can't knock it down (10:00 to 12:30)

| # | Time | Say | Do |
|---|---|---|---|
| 15 | 10:00 | "One story: the question and the ask, doing nothing, how it pays, what has to be true, how sure we are, what we considered." | The case page in seven beats. Point at an assumption: value, source, owner, confidence, date. |
| 16 | 10:50 | "The CFO lives in Excel. The same numbers, in Tarumã's own P&L lines." | **Download for Excel**: Summary, Monthly P&L, **Company P&L lines** (where the case lands on Digital account's lines, by year and scenario), Assumptions, Evidence. |
| 17 | 11:40 | "This version goes to approval. It's frozen: editing the draft never changes it." | **Freeze** → version 1. |

### Act 5: The decision, on the company's P&L (12:30 to 15:00)

| # | Time | Say | Do |
|---|---|---|---|
| 18 | 12:30 | "Last step: does it join the company forecast, and where does its money land?" | The forecast panel: **Add version 1 to the forecast**. "Where it lands": gross revenue and fixed costs (or a line the product team proposed and Finance accepted). |
| 19 | 13:10 | "Now the company with and without each case." | **See it in the company's projections**. Switch Pix to *Base* and Tarumã Investments to *Base*. Split by product: each case under its product's lines. The goals: break-even by 2027 still met, runway holds. |
| 20 | 14:00 | "A new product walks the same journey, from zero." | **Products › All products** → Tarumã Investments: its launch plan (every value sourced), its own P&L from its launch case, about **R$ 19.9M** over 36 months, payback in month 24. On Company projections it shows **Needs review**: its pitch was frozen before Carla accepted the goals, and it works against break-even and runway. Say it: "a goal accepted later still reaches every case". Ana reviews it on its page. |
| 21 | 14:30 | "Finance gets the same thing in Excel. Next: tracking the frozen version against actuals." | **Download for Excel** on Company projections. Close on the question every PM gets: *"Is it a good idea, and how do you defend it?"* |

## Numbers to expect (demo data as loaded, goals accepted as in step 5)

| What | Value |
|---|---|
| Net burn, last three months | R$ 8.18M a month |
| Runway at today's burn | 32.3 months |
| Pix, base: net profit over 36 months | about R$ 2.27M (depends on the values adopted live) |
| Pix payback: pessimistic / base / optimistic | not within 36 months / month 31 / month 15 |
| Pix must pay back by | month 14 (EBITDA break-even by December 2027) |
| Tarumã Investments, base: net profit over 36 months | R$ 19.87M, payback month 24 |
| Goals with both cases on | break-even 2027 met, growth met, runway holds |

## If something fails

- **Claude or MCP unavailable:** load with `npm run demo -- --fallback`.
  The analyst's findings, gaps, value-driver proposals and the three
  company goals are already waiting, proposed by "Claude (MCP)". Say they
  were proposed earlier and decide them live. Skip the Claude prompts in
  steps 5, 9 and 11. The statements are uploaded too: skip the upload in
  step 2.
- **"Mírdain's first take" doesn't start** (Claude Code missing): use
  **Ask Mírdain** from your Claude through MCP, or adopt the fallback's
  proposals. The rollout and costs can also be typed by hand.
- **The upload fails:** check the file is `data/taruma-statements.xlsx`,
  freshly written by `npm run demo`. If it still fails, reload with
  `npm run demo -- --fallback`: Carla's upload is already done and checked,
  and the profile waits for her signature. Start step 3 from the checks.
- **The web app shows an error:** terminal 1 must run `npm run api:demo` on
  the demo database. `npm run demo` resets everything in seconds.
- **Run it twice before any audience:** once in English, once in Portuguese.
