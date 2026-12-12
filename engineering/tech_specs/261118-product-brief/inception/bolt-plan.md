# Bolt plan

AI-DLC stage 2.9: Delivery Planning.

No dates (build tracker); bolts in order, each ending in a check. The
tracker has one build step for this PRD ("The brief", step id
`w3-wed-brief`), ticked when B4 is done, and the gate "PRD 03 done"
(`w3-wed-bt`), ticked after the "done when" is checked in the running app.

| Bolt | Units | Definition of Done | Main risk |
|---|---|---|---|
| B1 | U1 brief storage, U2 the bar | Answers and the bar have unit tests; a feature's case uses the bar in force; a PM gets 403 on Finance's actions; `npm test` and `npm run typecheck` pass; learning log updated | The case's payback target moves from a column to a rule. Cases without a feature must not change: covered by the existing tests |
| B2 | U3 attachments, U4 Claude reads the brief | The PDF test done with a real Claude and its result logged; uploads refuse a wrong type; Claude in Claude Desktop reads the brief, looks at a screen and proposes a finding and a gap | MCP clients differ in which content they accept (images yes; PDFs unsure). Test first, promise after |
| B3 | U5 the brief screen, U6 the change and research | Ana fills the five answers, sees history, attaches screens and the survey, adopts a finding; Carla sets the bar and decides an exception; both languages, both themes, phone width | The feature page changes its first view. The case tabs stay as they are, below the brief |
| B4 | U7 what's missing, U8 demo data | The Tarumã brief shows at least three gaps, retention evidence on top; the screen request closes on the second screen; `npm run demo -- --fallback` works without Claude. Tick `w3-wed-brief` | Drawing believable chatbot screens takes longer than it looks. Keep them plain: the mock's style, no device frame |

**If behind at the checkpoint:** cut in the PRD's order: R8 is already out;
then R9 (the screen request, U7's part); then R7 (U7 whole: the analyst
says what's missing in Claude instead). The core, the bar, attachments and
findings are never cut (demo plan, "the brief's core").

## Sequencing rationale

Storage and rules first, while no screen depends on them; the bar early,
because it changes how an existing case is judged. Attachments and the MCP
tools before any upload screen, so the PDF question is answered before the
screen promises anything. The screen comes once the data and rules are
real, and what's missing last, because it reads everything else.
