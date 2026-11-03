# Open decisions

Questions that are not answered yet. Don't assume an answer. When one is
decided, remove it here and record it in `decision-log.md` (for product
decisions) or `engineering/tech_specs/decisions.md` (for technical ones), then
update `CLAUDE.md`.

| Decision | What's already settled | What's still open | Details |
|---|---|---|---|
| **Customer definition** | Working hypothesis (2026-10-19): the user is the PM, the champion is the Head of Product, and the CFO is the final approver | Who pays, and what evidence (conversations with real PMs, Heads of Product and CFOs) supports all of this | `definitions/03-ideation/1-target-customer.md` |
| **Target market** | Demo company: Tarumã, a fictional payment institution. Demo initiative: Pix through its in-app AI chatbot | Whether the product targets fintechs only, or only uses one for the demo | `definitions/03-ideation/demo-scenario.md` |
| **Financial model scope** | Initiatives on existing products, with incremental impact against a baseline. Structured driver chains. One monthly retention rate per group. Excel export and import | Which P&L lines, unit economics, cash and runway, Brazilian taxes, time horizon, and monthly vs other granularity | `engineering/tech_specs/plan.md`, section 4 |
| **Full feature list** | F1-F22 in the feature set. AI runs in Claude through the skill and MCP | What each skill step does in detail | `definitions/03-ideation/4-feature-set.md` |
| **Hosting** | The demo runs locally on the founder's laptop | Where the product is hosted after the demo | — |
| **Product name** | `APP_NAME` is the placeholder "Case Lab" | The real name | `engineering/codebase/src/config/app.ts` |
| **Business model** | — | Pricing, payer, go-to-market | — |

Open technical questions are in `engineering/tech_specs/plan.md`, section 7.
