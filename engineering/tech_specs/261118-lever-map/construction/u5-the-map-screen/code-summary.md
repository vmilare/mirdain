# Code summary: U5 the map screen

- **The feature page:** Brief / Lever map / Case.
- **`LeverMap.tsx`:**
  - **Header:** the title, the 36-month contribution today, and the "no signed profile" notice (R7). Missing levers are listed.
  - **The chart:** a Recharts horizontal bar chart of each lever's change, in the data colour. Bars get plain numbers for drawing only; every number written on screen comes from the exact text.
  - **The ranked list:** each lever with its label chip, today's value, its range with the origin chip (an unsourced range is marked in the warning colour), and the change in R$, accounting style for costs. It opens (`<details>`) to show source, owner, confidence, date, where the range came from, and the contribution at each end. A lever the feature moves is highlighted with the reason.
  - **The analyst's proposals:** ranges and links, dashed, with Accept and Reject, hidden for Finance.
- **`formatMoneyCompact`** ("R$495.2M") and `lever-format.ts`.
- **Phone width:** three lines per lever.
- **Recharts 3.10.0, pinned:** 3.11.0 was a day old.

## Checked

Headless Chrome, as Ana at 1280 and 390 px and as Carla at 390 px, no console errors. With the fallback's benchmarks accepted, retention ranks first (R$ 495M) and the tax rate last (R$ 0).

| Requirement | Where |
|---|---|
| FR11 the screen, FR13 both languages | `LeverMap.tsx`, `locales/*.json` (`levers`, `lever.name`) |
