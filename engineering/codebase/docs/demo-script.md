# Demo script: Tarumã's "Pix through the chatbot" (about 10 minutes)

The story from `definitions/03-ideation/demo-scenario.md`, step by step: what to run, what
to say, what to click. Everything shown is fictional (core principle 6).

> **Out of date since 2026-11-20.** Steps 4 to 9 use the first prototype's
> screens (Inbox, Assumptions, Defend, Track), which were removed from the
> app when the journey became the feature's only menu (decision log). The
> MCP steps (2 and 3) still work. Demo script v2, from the website to the
> CFO's approval, replaces this one in the "Demo ready" stage of the build
> tracker. The old screens are in git up to commit e5c2c9c.

## Before the audience arrives (5 minutes)

1. From `engineering/`: `npm run demo`: fresh demo database and `engineering/data/taruma-baseline.xlsx`.
2. Terminal 1: `npm run api:demo`. Terminal 2: `npm run web`.
3. Open <http://localhost:5173> (the marketing website) and click "Access
   the product", or go straight to <http://localhost:5173/app>. Sign in as
   **Ana Souza**, set the language the audience prefers. (Carla Mendes is
   the administrator: sign in as her to show adding and removing a user.)
4. In Claude (Desktop or Code), check the MCP server `cases` points to
   `engineering/data/demo.sqlite` and the `initiative-case` skill is installed
   (`engineering/codebase/docs/connect-claude.md`). Ask "list my cases" once to warm it up.
5. Have the three files in `engineering/codebase/demo/research/` ready to attach in Claude.

## The run

| # | Time | Say | Do |
|---|---|---|---|
| 1 | 0:00 | "It's budget season. Nubank, Itaú and BB already let you pay by chat. Ana, a PM at Tarumã, has to defend building it, and Pix is free: no direct revenue." | Show the question at the top of the web app. |
| 2 | 0:45 | "She starts where PMs start: a question, in her own Claude." | In Claude: *"Is Pix through our chatbot a good idea, and how do I defend it to the CFO?"* Claude finds the case, reads it, runs the model and quotes payback and break-even. |
| 3 | 2:00 | "The AI never produces the numbers. It reads the company's research and *proposes*." | Attach the three `demo/research/` files: *"Read our survey, focus groups and data memo. What supports or weakens the case?"* Claude proposes evidence with page numbers, and should catch that adoption (30%) is above what the survey supports (31% intent × 40–60% conversion). |
| 4 | 4:00 | "Nothing enters the case without a human owner." | Web app → **Inbox**. Accept "Retention gain" with owner **Bruno Lima (Data)**. Accept the adoption challenge or value Claude proposed live. Reject one item. |
| 5 | 5:00 | "Every number traces back to a person, a source and evidence." | **Assumptions** → the retention gain card: owner, "AI suggestion", the reason, the old value in history, and the warning that observational data can't prove cause. |
| 6 | 6:00 | "So, is it a good idea? The tool doesn't say yes or no. It says what has to be true." | **Defend**: break-even ("a gain of X points pays back by month 24"), the three scenarios, and where the CFO will push. |
| 7 | 7:30 | "The CFO lives in Excel." | **Defend** → *Download the case for Excel*; open it briefly. |
| 8 | 8:00 | "The CFO approves a pilot with a control group. That version is frozen." | **Track** → name it "Approved by the CFO", Base, **Freeze**. |
| 9 | 8:45 | "Three months later: actuals against the approved version, never the live one." | **Track** → enter month 1 squad cost **220000** → the comparison shows +R$ 4,000 (+1.85%). Optionally change an assumption and show the comparison doesn't move. |
| 10 | 9:30 | "The pilot's control group turns 'we think' into 'we measured'." | Back to the retention gain card: the warning clears once *customer behavior* evidence (the pilot) is added. Add it live with **Add evidence**. |

## Numbers to expect (demo data as loaded)

| What | Value |
|---|---|
| Payback: pessimistic / base / optimistic | not within 36 months / month 16 / month 9 |
| Break-even retention gain (payback by month 24) | 0.638 points (base assumes 1) |
| Cumulative net impact at month 36, base | R$ 18,625,318 |
| Month 1 squad cost (frozen) | R$ 216,000 |

If you accept Claude's lower retention gain (0.7 points) in step 4, the base
case pays back later; that's fine and makes the point of step 6 stronger.

## If something fails

- **Claude or MCP unavailable:** skip steps 2–3. The inbox already holds
  seven suggestions from "Claude (MCP)"; say they were proposed earlier and
  continue from step 4.
- **The web app shows an error:** check terminal 1 is running the API on the
  demo database; `npm run demo` resets everything in a second.
- **Run it twice before any audience** (block B8): once in English, once in
  Portuguese.
