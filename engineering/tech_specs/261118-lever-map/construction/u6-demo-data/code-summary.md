# Code summary: U6 demo data and fallback

- **`npm run demo`** loads the digital account's revenue drivers (U2).
- **`--fallback`** also proposes, labelled fictional:
  - **four benchmark ranges:** retention 97.5%–99.0%, interchange 0.5%–0.7% (the regulatory cap), the tax rate fixed by law, and the retention trend from 0 to −0.06 pp a month;
  - **two Pix links:** retention, and cost to serve.
- **Why these four:** they're the levers whose own history can't give a plausible range.

| Requirement | Tests |
|---|---|
| FR12 | `load-demo.test.ts` (1 new) |
