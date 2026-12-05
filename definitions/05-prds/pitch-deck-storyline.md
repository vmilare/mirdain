# Pitch deck storyline (draft)

- **Status:** draft, to fold into a PRD (with PRD 06) and defend in a product review
- **Asked by:** the founder, 2026-12-04
- **Audience:** the Finance team (FP&A, then the CFO), as a deck of at most 15 slides
- **Last updated:** 2026-12-04

## Why a standard storyline

The PM builds a case through the journey (brief, value drivers, value
sizing, pitch, forecast). Every step leaves decisions behind: which
customer and need, which drivers the feature moves and in which direction,
which goals and costs, which evidence, which of the analyst's proposals
were adopted or dismissed, which P&L lines the money lands on, whether it
joins the forecast. The deck tells that story the same way every time, so
Finance learns to read it once and can compare any two cases. Only the
content changes, and all of it comes from the platform.

## Rules every deck follows

1. **Answer first.** Slide 2 says what the case asks and what it gives.
   The rest is the reasoning behind it (the pyramid principle: answer,
   then the arguments, then the evidence).
2. **An action title on every slide.** A sentence that says the slide's
   point, written from the data by a fixed pattern. For example: "Pix
   through the chatbot adds R$2.3M of net profit over 36 months and pays
   back in month 31". The deck never says "yes" or "no". It says what has
   to be true.
3. **Every number comes from the model,** from the frozen version the deck
   is stamped with. The deck and the Excel workbook always agree (PRD 06,
   R6).
4. **Computed, found and suggested look different.** Model numbers, the
   evidence's figures (with source and date) and the analyst's suggestions
   each have their own style (CLAUDE.md, the journey).
5. **Missing shows as missing.** A step the PM skipped leaves its slide in
   place, marked "not decided yet". It's never hidden, since a gap is
   information for Finance.
6. **15 slides, never more.** The 15 below are fixed. A variant changes a
   slide's content, never the count. Detail beyond 15 goes to the appendix
   (the Excel workbook and the case page).
7. **Every decision has an owner and a date.** Who confirmed a driver, set
   a goal, closed a gap, chose the landing lines or added the case to the
   forecast.

## The storyline: four acts, 15 slides

### Act 1: The ask and the answer (slides 1 to 3)

| # | Slide | The question it answers | Action title pattern | Where the content comes from |
|---|---|---|---|---|
| 1 | Cover | What is this, and which version? | "{name}: {question}" | Feature or product name, the brief's question, product, PM; stamp: frozen version, date, by whom (PRD 06, R5) |
| 2 | The ask and the answer | What do you want, and what do we get? | "{ask}: {net profit} over {horizon} months, payback in month {m} ({in time / n months late} for {main goal})" | The brief's ask; the base case's net profit and payback; the range across the three scenarios; the payback target (the main goal's month); pro or against each company goal |
| 3 | Where the company stands | Why does this matter now? | "{company} aims for {main goal} by {month}; {product} contributes {contribution} today" | The company's goals (setup, accepted by Finance); the product's P&L, last 12 months; the pro forma without features. **New product:** the gap it fills in the portfolio |

### Act 2: Why it works (slides 4 to 9)

| # | Slide | The question it answers | Action title pattern | Where the content comes from |
|---|---|---|---|---|
| 4 | Customer and need | Who is it for, and what's their problem? | "{customer} needs {need}" | The brief's core (customer, need, value proposition), Olsen's pyramid; the research attached |
| 5 | The change | What exactly are we building, and when? | "Launch in month {launch}, full adoption by month {n}" | The brief's change, screens (Figma); the PM's rollout (launch month, months to full adoption, settle months per driver) |
| 6 | Doing nothing | What happens if we don't? | "Without it, {product} reaches {net revenue} in year 3" | The product's pro forma without features (its own P&L, three years). **New product:** a zero baseline: "without it, nothing", plus the market the brief sizes |
| 7 | Value drivers | What makes the product succeed, and which drivers does this move? | "{n} drivers move the result; this moves {driver A} up and {driver B} down" | The product's key metrics ranked by their 36-month contribution (a tornado chart); the drivers the feature moves, with direction, who proposed them (brief, analyst, PM) and the PM's confirmation |
| 8 | Value sizing | How much does each driver move? | "{driver}: {today} → {target} by month {m}, on {evidence}" | Each confirmed driver's goal (reach × effect, or the analyst's frame), today's value and target, the band check, the evidence cited with strength and source |
| 9 | Costs | What does it cost to build and run? | "R${build} to build, R${run} a month to run" | The cost lines (one-off, monthly, from and until), their owners; the tech section (team, timeline, infrastructure, AI cost) |

### Act 3: Is it sound? (slides 10 to 13)

| # | Slide | The question it answers | Action title pattern | Where the content comes from |
|---|---|---|---|---|
| 10 | How it pays, line by line | When does the money come in, and where does it show? | "Pays back in month {m}; revenue lands on {line}, costs on {line}" | The monthly and cumulative net impact; the payback against the main goal's month; **where it lands on the product's P&L** (the PM's choice of revenue and cost line), years 1 to 3 by line |
| 11 | What has to be true | What must happen for this to work? | "It breaks even if {driver} reaches {break-even} (target {target})" | Break-even per driver against its target; the three scenarios (pessimistic, base, optimistic) side by side |
| 12 | How sure we are | How much of this is measured, and how much is guessed? | "{x}% of the value rests on high-confidence assumptions" | Each assumption's confidence, source, owner and date (tenet 2); the evidence strength per driver; what's guessed against what's measured |
| 13 | What we considered | What did we weigh and reject? | "{n} challenges answered, {m} proposals dismissed, {k} gaps closed" | The analyst's proposals the PM adopted, adapted or dismissed; the CFO-style questions answered; risks and analogues kept; the brief's gaps closed (finding, source, the change it made, before → after) |

### Act 4: The decision (slides 14 and 15)

| # | Slide | The question it answers | Action title pattern | Where the content comes from |
|---|---|---|---|---|
| 14 | What it does to the company | Does it move us toward our goals? | "With it, {main goal} is {met / missed} by {month}; runway {+/− n} months" | Company projections with and without the case: revenue, EBITDA, cash and runway; each goal met or missed; the company's value two ways (DCF and EV/Sales); the PM's review when the case works against a goal |
| 15 | The decision and how we'll track it | What are we approving, and how will we know? | "Approve version {v} into the forecast; we track {drivers} monthly" | The frozen version and its forecast status; the drivers and costs to track against actuals (orçado x realizado, Track); the review dates; pointers to the Excel workbook and the case page |

## Variants: same 15 slides, different content

| Case type | What changes |
|---|---|
| **Feature on a product sold today** (Pix through the chatbot) | The default: the baseline is the product's own pro forma, and the impact is incremental. |
| **New product** (PRD 08) | Slide 3 shows the gap in the portfolio. Slide 6 has a zero baseline plus the market the brief sizes. Slide 7 ranks the drivers of a product built from zero. Slide 10 shows the product's whole P&L, not an increment. Slide 14 adds a new product column to the company's projections. |
| **Efficiency or cost-saving feature** | Slide 8 sizes cost drivers (cost to serve, acquisition). Slide 10 shows the saving landing on a cost line, and the revenue line shows nothing. |
| **A case that works against a company goal** | Slides 2 and 14 carry the PM's review word for word, beside the goal it works against. It can't be hidden. |
| **A case that misses the payback target** | Slide 2's title says "n months late". Slide 11 shows what would have to be true to be in time. |
| **A case not in the forecast yet** | Slide 15 asks to add it. Once it's in, slide 15 reports the version in the forecast. |

## Built on what exists

- **PRD 06's case page has seven beats.** The deck spreads them over the
  four acts: the question and the ask (slides 1 and 2), do nothing (6), how
  the bet pays (10), what has to be true (11), how sure we are (12), what
  we considered (13), the deal (15).
- **The deck adds three slides** the platform now supports: the company's
  goals and where the product stands (3), where the money lands on the
  P&L (10), and the company forecast decision (15).
- **Export:** a printable deck from the same frozen content as the case
  page and the Excel workbook (`PitchContent`), so the three never
  disagree.

## Open questions

- Format: a printable HTML deck, like the case page today, or a .pptx
  file Finance can edit? Editable slides break "the same numbers
  everywhere" unless they're stamped and read-only.
- Who presents: the PM alone, or the PM with the Head of Product? It
  decides whether slide 3 speaks for the company or for the product.
- Should Finance's sign-off (the forecast decision) be recorded on slide
  15 after the meeting, as the "approved" stamp?
