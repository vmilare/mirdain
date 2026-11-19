# Code summary: U5 the brief screen

## What was built

- **The feature page** opens on the brief, with a Brief / Case switch under the journey. The case's tabs are unchanged.
- **What we already know:** the company (or "standard template" before setup), the product, and its latest metrics, reusing `MetricsSection` with its source chips.
- **The core:** the four answers, each with Save (shown only when the text changed), who and when, and history in `<details>`.
- **The bar:** the bar in force and its source, written out. Then, depending on the state:
  - no company bar yet: the PM's estimate;
  - otherwise: "Request an exception", with months and a reason;
  - a waiting request: Finance sees Approve and Reject with a note (never on their own request); everyone else sees that it waits;
  - earlier requests: in `<details>`.
- **Company › Goals:** Finance sets the company bar; a PM sees it. The subtab left the "soon" list.

## Checked

- 342 tests pass; typecheck clean.
- Headless Chrome (DevTools protocol, a scratch script) at 1280 and 390 px, as Ana and as Carla: no sideways scroll, no console errors.
- As Carla, clicking Approve on Ana's 18-month request made 18 months the bar in force (`source: exception`).

## Traceability

| Requirement | Where |
|---|---|
| FR1 opens on the brief | `FeatureScreen.tsx` (Brief is the default tab) |
| FR2 answers with history | `AnswerField.tsx` |
| FR4 what we already know | `BriefScreen.tsx`, `KnownSection` |
| FR5 to FR7 the bar | `BarPanel.tsx`, `CompanyGoals.tsx` |
| FR17 both languages | `locales/*.json` (`brief`, `goals`) |

## Decisions

- **A Brief / Case switch, not the case below the brief.** One long page was hard to scan; the switch keeps the case one click away.
