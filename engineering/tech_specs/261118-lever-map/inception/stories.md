# User stories

AI-DLC stage 2.4: User Stories. Ana Souza (PM), Rafael Costa (Head of
Product), Carla Mendes (Finance, reads).

## S1: See what drives value

As a PM, I want the levers of my product's business in one place, ranked by
how much each moves its result, so that I argue about the numbers that
matter.

**Covers:** FR1, FR2, FR4, FR6, FR11

- Given the Pix feature, when Ana opens Lever map, then she sees the digital
  account's levers ranked by the change in the 36-month contribution, each
  with its label (company, domain, market) and the change in R$.
- Given the ranking, then retention sits near the top and the tax rate near
  the bottom, as the model computes.

## S2: Trust each number

As a Head of Product, I want each lever's value, range, source, owner and
confidence, so that I can challenge the weak ones before the CFO does.

**Covers:** FR3, FR4, FR5, FR10

- Given a lever, when Rafael opens it, then he sees today's value, unit,
  range, where the range comes from, source, owner and confidence.
- Given no accepted benchmark, then retention's range is its 12-month low
  and high (98.50% to 98.83%), sourced to the operating figures.
- Given a lever whose history is flat, then its range is ±10%, labelled
  "default range, no source", at low confidence.
- Given no signed company profile, then the map says its values come from
  the product's figures.

## S3: Use a benchmark the analyst found

As a PM, I want the analyst to find benchmark ranges with their source, and
to decide myself whether they apply, so that the ranges are defensible.

**Covers:** FR7, FR9

- Given Claude proposes a range for retention with a source and date, then
  the lever shows it as a proposal with Accept and Reject.
- Given Ana accepts it, then it becomes the range, signed, and the ranking
  is computed again.

## S4: Place my feature on the map

As a PM, I want to see which levers my feature moves and why, so that the
case is about the right numbers.

**Covers:** FR8, FR11

- Given Claude proposes that Pix moves retention and cost to serve, each
  with a reason, when Ana accepts them, then both are highlighted with the
  reason.
- Given a link Ana rejects, then it isn't highlighted.

## S5: The demo runs without Claude

**Covers:** FR12

- Given `npm run demo -- --fallback`, then a benchmark range for retention
  and the two Pix links wait as proposals.
