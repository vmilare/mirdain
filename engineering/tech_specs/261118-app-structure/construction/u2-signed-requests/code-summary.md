# Code summary: U2 signed requests

AI-DLC stage 3.5. Written 2026-11-18.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/service/errors.ts` | `UnauthorizedError`, `ForbiddenError` |
| `engineering/codebase/src/service/user-service.ts` | `findSignedInUser`, `listUsers`, `addUser`, `removeUser`; readable ids |
| `engineering/codebase/src/api/signed-in.ts` | `requireSignedIn` middleware, `USER_HEADER`, `SignedResponse` |
| `engineering/codebase/src/api/requests.ts` | Name fields removed; `AcceptRequest` (owner only), `NewUserRequest` |
| `engineering/codebase/src/api/app.ts` | Every write route signed; `GET/POST /api/users`, `DELETE /api/users/:id`; 401 and 403 |
| `engineering/codebase/web/src/session.ts` | The signed-in user's id in `localStorage` |
| `engineering/codebase/web/src/api.ts` and six components | The header on every request; no names sent |
| `user-service.test.ts`, `app.test.ts` | 17 new tests |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR5 (every change signed by a real user) | `signed-in.ts`, the write routes | `app.test.ts`, "signed changes" |
| FR6 (only the administrator; never the last one) | `user-service.ts`, user routes | `user-service.test.ts`; `app.test.ts`, "access management" |

## Results

243 tests pass (17 new); `npm run typecheck` is clean.

## Deviations from the plan

- **Reads need no signature** (FR5 said every request). The web app sends
  the header on every request anyway; the API only requires it on changes.
  Reason: the Excel downloads are plain links that can't carry a header,
  and the sign-in list has to load before anyone is signed in.
- **Freezing a version and creating a case require a signature but don't
  store it yet:** those tables have no "by" column. Not in this spec;
  logged for PRD 06, where the frozen version becomes the approved case.
- **Until U4, the web app can read but not save:** nothing sets the user id
  yet, so every change answers 401. The demo database also has no users
  until U3 updates the loader.
