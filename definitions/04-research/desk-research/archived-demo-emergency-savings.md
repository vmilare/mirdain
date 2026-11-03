# Archived demo scenario: emergency savings (2026-10-19 to 2026-10-29)

> Replaced on 2026-10-29 by Pix through an AI chatbot (see `definitions/03-ideation/demo-scenario.md`
> and `definitions/02-workplan/decision-log.md`). Kept for reference; not maintained.

The story the live demo tells. Everything here is **fictional**: the company,
its people and its BRL figures (core principle 6). Real companies are only
references for realistic business models; see
`definitions/04-research/desk-research/demo-company-references.md`.

## Two levels: keep them apart

| Level | Who | Their customer |
|---|---|---|
| **Our product** | PM at the fictional fintech (user), their Head of Product (champion) | — |
| **Demo company** | The fictional fintech | Employers: Brazilian services companies, smaller than the Dells of the world, with solid funding |

The employers are the **fintech's** customers, not ours. In the demo, they
show up only as assumptions in the model (how many sign up, what fee they pay,
how many employees opt in).

## The company

- **Name:** to be decided (fictional; check that no real Brazilian fintech uses
  it).
- **Today:** a Brazilian fintech with a digital account and an employer
  channel. It sells financial products to companies, which offer them to their
  employees.
- **Stage:** scale-up, funded, with a CFO, a Head of Product and several PMs.

## The initiative

**Emergency savings as an employee benefit for small and mid-sized services
companies.**

- Employees choose an amount to save every month, deducted from payroll into a
  liquid savings account they can withdraw from at any time.
- The employer pays a monthly fee per participating employee.
- **The employer match is optional.** Version 1 has no match; the match is a
  scenario to compare.
- **Why these employers:** well-funded services companies compete for talent
  and use benefits to keep people. Large companies are already served
  (pension plans, Onze); smaller ones mostly aren't.

## Revenue and cost drivers (first draft)

| Line | Driver | Notes |
|---|---|---|
| Fee revenue | Employers × participating employees × fee per employee | |
| Revenue on balances | Average balance × yield the fintech keeps | Check the rules on investing customer balances (payment institution) |
| Revenue taxes | On gross revenue | Depends on the tax regime; check |
| Sales cost | Cost to win each employer (CAC) | B2B sale through HR |
| Onboarding and support | Per employer, per employee | |
| Squad cost | Engineers, design, PM, with payroll charges | The resource being asked for |
| Match cost (scenario only) | Paid by the employer, not the fintech | Affects employer willingness to pay, not the fintech's P&L directly |

## Key assumptions and confidence

| Assumption | Confidence | Why |
|---|---|---|
| Employers signed per month | Low | New product, no benchmark |
| Employer fee per employee | Low | Cost is the main barrier for SMEs |
| Employee opt-in rate | Low | No Brazilian SME benchmark |
| Monthly saving per employee | Medium | Survey data on savings capacity |
| Withdrawal rate | Low | Emergency money: it is *meant* to be withdrawn |
| Match is not treated as salary | Low | Legal opinion pending (see `definitions/04-research/desk-research/employer-savings-research.md`) |

## The moment of use (story)

1. **Trigger:** budget season (Q4). The PM believes the employer channel can
   grow with a savings product, and needs one squad for two quarters.
2. **Testing the idea:** the PM builds the case in the product, starting from
   the company's P&L structure. Most assumptions are marked *low confidence*.
   Pessimistic, base and optimistic scenarios show what has to be true for the
   case to work.
3. **Champion review:** the Head of Product compares it with the team's other
   initiatives and pushes the weakest assumptions before it reaches the CFO.
4. **CFO meeting:** the CFO challenges opt-in and the payroll-charge risk. Each
   assumption shows its source, owner and confidence, so the discussion is
   about the right thing.
5. **Decision:** staged funding. One squad for one quarter, with checkpoints:
   _X_ employers signed and _Y_% employee opt-in unlock the next quarter. The
   approved projection is frozen.
6. **Follow-up:** monthly actuals are compared with the frozen projection. At
   the checkpoint, the case for the next tranche is ready.

## Open questions

- [ ] Which employers exactly: well-funded tech and professional services
      (higher salaries, less need), or labor-intensive services like health,
      logistics and facilities (lower salaries, more need, less money for
      benefits)?
- [ ] **Reframe as a change to an existing product** (decided 2026-10-29:
      existing products come first). The initiative above is a new product
      line. Proposal: offer emergency savings first to the fintech's
      *existing* employer customers, as a new feature of the employer
      channel. The baseline is the current employers, enrolled employees,
      revenue and employer churn. The incremental impact is fee revenue plus
      lower employer churn.
- [ ] The fictional company's name.
- [ ] Do flexible-benefit platforms (benefit cards) compete with this, or are
      they a channel?
