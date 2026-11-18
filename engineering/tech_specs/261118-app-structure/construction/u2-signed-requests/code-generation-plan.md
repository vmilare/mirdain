# Code-generation plan: U2 signed requests

AI-DLC stage 3.5. Claude writes the code and its tests, one step at a time.

## Steps

### Step 1: `engineering/codebase/src/service/errors.ts` (additions)
- [x] Done
- **Purpose:** `UnauthorizedError` (401) and `ForbiddenError` (403).

### Step 2: `engineering/codebase/src/service/user-service.ts`
- [x] Done
- **Purpose:** find the signed-in user; list, add and remove users with
  rules 3 to 6.
- **Test:** `user-service.test.ts`.

### Step 3: `engineering/codebase/src/api/signed-in.ts`
- [x] Done
- **Purpose:** the middleware that turns the header into a user, or a 401.
- **New concept:** Express middleware, and `response.locals` typed through
  `Response<unknown, SignedLocals>`.

### Step 4: `engineering/codebase/src/api/requests.ts` and `app.ts`
- [x] Done
- **Purpose:** request bodies lose the name fields; every write route runs
  the middleware and signs with `response.locals.user.name`; user routes;
  401 and 403 in `statusFor`.
- **Test:** `app.test.ts`: signed history, 401 three ways, open reads,
  user management, 403, last administrator.

### Step 5: `engineering/codebase/web/src/session.ts`, `api.ts`, components
- [x] Done
- **Purpose:** the web client sends the saved user id on every request and
  stops sending names. The sign-in screen that sets the id is U4.
