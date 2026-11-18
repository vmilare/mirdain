# Open decisions

Questions that are not answered yet. Don't assume an answer. When one is
decided, remove it here and record it in `decision-log.md` (for product
decisions) or `engineering/tech_specs/decisions.md` (for technical ones), then
update `CLAUDE.md`.

| Decision | What's already settled | What's still open | Details |
|---|---|---|---|
| **Customer definition** | Working hypothesis (2026-10-19): the user is the PM, the champion is the Head of Product, and the CFO is the final approver | Who pays, and what evidence (conversations with real PMs, Heads of Product and CFOs) supports all of this. Company setup (vision, 2026-11-03) adds FP&A as the likely owner of setup, which may make the CFO the buyer rather than only the approver | `definitions/03-ideation/1-target-customer.md` |
| **Target market** | Demo company: Tarumã, a fictional payment institution. Demo initiative: Pix through its in-app AI chatbot | Whether the product targets fintechs only, or only uses one for the demo | `definitions/03-ideation/demo-scenario.md` |
| **Financial model scope** | Initiatives on existing products, with incremental impact against a baseline. Structured driver chains. One monthly retention rate per group. Excel export and import | Which P&L lines, unit economics, cash and runway, Brazilian taxes, time horizon, and monthly vs other granularity | `engineering/tech_specs/plan.md`, section 4 |
| **Full feature list** | F1-F22 in the feature set. AI runs in Claude through the skill and MCP | What each skill step does in detail | `definitions/03-ideation/4-feature-set.md` |
| **Case story formats in the demo** | One story, three formats (case page, deck, Excel) from one source (2026-11-03). Excel export exists | Which formats ship by the demo. Whether the deck is a .pptx or a slide view of the case page printed to PDF | `definitions/01-problem-statement/product-vision.md`, F25 |
| **Excel with formulas?** | Excel export of values exists (F16) | FP&A may want live formulas to audit. Formulas would be a second copy of the model that can disagree with it (tenet 1). Values plus a methodology sheet avoid that | F16, F25 |
| **Tech team's role** | In the vision, tech owns the cost levers and reads the case (2026-11-03) | Whether that is a real need, or the tech lead never sees business cases today | `definitions/01-problem-statement/product-vision.md` |
| **Hosting** | The demo runs locally on the founder's laptop | Where the product is hosted after the demo. How the Haas evaluator reaches the marketing website and the product (a local run, a recording, or an unlisted link) | PRD 07 |
| **Product name** | Decided 2026-11-12: Mírdain (decision log) | A trademark search (INPI and the Tolkien Estate's marks) before any public use, including the marketing website | `engineering/codebase/src/config/app.ts` |
| **Feature management** | Features belong to one product, each with goals in marketing and operating metrics it must reach to bring value; hypothetical features; create a new feature; implementation from idea to financial approval (2026-11-17) | The founder's draft is unfinished: how a feature's goals differ from a product's case ("a much more defined goal, more related to high-level marketing indicators and not fully …"), and which metrics a feature's goals can use | PRD 01, PRD 03 |
| **Product metrics** | Existing products show new users, churned users, NPS, revenue per user, lifetime value and overall CAC (2026-11-17) | Whether the 2026-11-04 unit-economics cards (contribution margin, LTV/CAC, CAC payback, retention by cohort) stay beside them. Where NPS comes from: it isn't in the operating-figures sheet yet | PRD 01, section 7; PRD 02 |
| **Business model** | — | Pricing, payer, go-to-market. Whether company setup is self-serve or an onboarding service | — |

Open technical questions are in `engineering/tech_specs/plan.md`, section 7.
