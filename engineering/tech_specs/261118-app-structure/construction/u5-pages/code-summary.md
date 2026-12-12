# Code summary: U5 pages

AI-DLC stage 3.5. Written 2026-11-18.

## Design notes

- **Company page:** About (name, legal type), Who has access, and one
  dashed Financials panel naming what company setup (PRD 02) will bring:
  statements by product, cash burn and runway, pro forma, goals, import and
  export.
- **Access:** everyone sees the list; only the administrator sees Add and
  Remove. Remove asks once more in the row itself. The API refuses members
  anyway (403); hiding the buttons is about not offering what won't work.
- **Products page:** one card per existing product with its feature count;
  "Add a product" opens a form and then the new product.
- **Product page:** Rename (name and description); the features with who
  proposed them and when; "Propose a feature" creates the feature and its
  case, then opens it. The question is optional: left empty, it becomes
  "Is <feature> a good idea, and how do I defend it?" in the user's
  language, from the translation files.
- Headings and paragraphs inside panels, page heads and cards lose their
  page-wide margins; the grid gaps space them.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/web/src/components/CompanyPage.tsx` | About, access management, the Financials placeholder |
| `engineering/codebase/web/src/components/ProductsPage.tsx` | Product cards; add a product |
| `engineering/codebase/web/src/components/ProductPage.tsx` | Rename; features; propose a feature |
| `engineering/codebase/web/src/styles.css` | Sign-in, panels, page heads, product cards, feature rows, phone layout |
| `engineering/codebase/docs/demo-script.md`, `connect-claude.md` | Sign in as Ana; the case is under Products → Digital account |

## Traceability

| Requirement | Code | Check |
|---|---|---|
| FR6 in the UI (R15) | `CompanyPage.tsx` | Screenshots: Carla sees Add and Remove; Ana sees neither |
| FR8 (products) | `ProductsPage.tsx`, `ProductPage.tsx` | Screenshot; API tests |
| FR9 (feature lands on its page) | `ProductPage.tsx` | API and service tests; manual |
| FR10 (Company page) | `CompanyPage.tsx` | Screenshot |

## Results

264 tests pass; typecheck clean; `vite build` passes. Checked at 1280px
and 390px, light and dark, English and Portuguese: no sideways scroll.
