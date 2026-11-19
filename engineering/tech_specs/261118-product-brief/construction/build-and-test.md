# Build and test: PRD 03, the product brief

## How to run it

From `engineering/`:

```bash
npm test               # 355 tests
npm run typecheck      # clean
npm run demo           # Tarumã, with Carla's 12-month bar and an empty Pix brief
npm run demo -- --fallback   # also Claude's findings and gaps, as proposals
npm run api:demo       # API on 3001
npm run web            # app on 5173
```

To attach in the demo:
- screens: `codebase/demo/screens/pix-draft.png`, `pix-confirm.png`;
- research: `codebase/demo/research/`.

Claude Desktop needs the `cases` MCP server (`codebase/docs/connect-claude.md`); quit and reopen it after the server's code changes.

## Results (2026-11-18)

| Bolt | Units | New tests | Checked in the app |
|---|---|---|---|
| B1 | U1 brief storage, U2 the bar | 24 | API |
| B2 | U3 attachments, U4 Claude reads the brief | 23 | PDF test in Claude Desktop: passed |
| B3 | U5 the brief screen, U6 the change and research | 0 (UI) | Headless Chrome at 1280 and 390 px, as Ana and as Carla; Carla's Approve made the exception the bar in force |
| B4 | U7 what's still missing, U8 demo data | 13 | Fallback: the gaps in order; the second screen closed the confirmation request |

In all: 295 → 355 tests.

## PRD 03's "done when", to check together

1. Ana fills the Pix brief's core, and History shows an edited answer.
2. The company's bar (12 months, entered by Rafael) shows read-only; the brief says the base case misses it; Ana writes why it's still worth doing, and the check leaves "what's still missing".
6. Signed in as Carla (Finance), everything reads and nothing can be changed.
3. Ana attaches the two screens and the survey.
4. Claude reads the brief (`get_brief`, `get_attachment`) and proposes findings and gaps; or the fallback is loaded.
5. "What's still missing" shows at least three gaps, retention evidence first; the second screen closes the confirmation request.
