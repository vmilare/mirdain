# Code summary: U4 switch-over

Written 2026-11-12.

| File | Change |
|---|---|
| `src/model/retention-case.ts` | `runRetentionCase` checks the inputs (same messages as before) and calls the adapter |
| `src/model/break-even.ts` | Reads the baseline retention from the engine; bisection moved to U5 |
| `src/model/retention-bridge.ts`, `.test.ts` | Deleted; the bridge's hand-checked tests now run through the engine in `standard-retention-tree.test.ts` |
| `src/model/engine/standard-retention-tree.test.ts` | Tree checks, the golden master (7 cases), the two worlds by hand |

**FR7:** the service, API, MCP server, Excel export and web app didn't
change. All tests pass, including the demo test (payback month 16) and the
break-even digits (0.00638407293599804921413465308).

**Error messages:** a trend that pushes retention out of range now names
the node: `"baselineRetention" in month 3 must be between 0 and 1`. Input
errors keep the assumption's name (`Chatbot Pix adoption`).
