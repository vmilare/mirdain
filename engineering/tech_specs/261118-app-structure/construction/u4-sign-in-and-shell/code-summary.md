# Code summary: U4 sign-in and shell

AI-DLC stage 3.5. Written 2026-11-18.

## Design notes

- **Sign-in is a list of current users** (after the approved mock). The
  chosen id is kept in the browser; the saved sign-in counts only while
  that user is still on the list, so a removed user is sent back to sign in.
- **A router of our own**, `web/src/router.ts`: four pages (products,
  product, feature, company) under `/app`, read from and written to the
  address bar with the History API. `RouteLink` is a real `<a href>`, so
  ctrl-click opens a new tab.
- **The sidebar** shows Company, Products, and each product with its
  features one step in. Below 860px it is a bar across the top, and the
  product tree is hidden there (the Products page lists them).
- **Today's case screen moves in unchanged** under the feature page.
- `PRODUCT_PATH` moved from `site/Site.tsx` to `router.ts`, so the router
  and its tests don't load the website.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/web/src/router.ts` | `Route`, `routeFromPath`, `pathOf`, `useRoute`; `PRODUCT_PATH` |
| `engineering/codebase/web/src/router.test.ts` | 3 tests: each path, unknown paths, round trip |
| `engineering/codebase/web/src/components/RouteLink.tsx` | A link that navigates without reloading |
| `engineering/codebase/web/src/components/SignIn.tsx`, `Avatar.tsx` | The sign-in card; initials |
| `engineering/codebase/web/src/components/Sidebar.tsx` | Company, Products and their features; who is signed in, Sign out, language, theme |
| `engineering/codebase/web/src/App.tsx` | Sign-in gate, the portfolio loader, the open page |
| `engineering/codebase/web/src/components/FeatureScreen.tsx` | Breadcrumbs and description above `CaseScreen` |
| `engineering/codebase/web/src/api.ts` | Users, portfolio, product and feature calls |
| `engineering/codebase/web/locales/*.json` | `signIn`, `nav`, `role`, `status`, and app keys; the typed-name keys removed |

## Traceability

| Requirement | Code | Check |
|---|---|---|
| FR4 (sign-in) | `SignIn.tsx`, `App.tsx`, `session.ts` | Screenshots: sign-in; signed in as Carla and Ana |
| FR7 (shell, paths, back and forward) | `router.ts`, `Sidebar.tsx` | `router.test.ts`; screenshots at 1280 and 390px, light and dark, no sideways scroll |
| FR17 (both languages) | `locales/*.json` | `translations.test.ts`; screenshot in Portuguese |

## Deviations from the plan

- The journey steps on the feature page come with U6, since they are the
  implementation status's steps.
- The components still check `userName !== ""` before saving; with
  sign-in that check can no longer fail. Left in place, as a guard.
