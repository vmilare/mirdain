# Functional design: U2 signed requests

AI-DLC stage 3.1. Covers FR5 and FR6.

## Behavior

| Request | Without `X-User-Id` | Unknown or removed user | Member | Administrator |
|---|---|---|---|---|
| Any `GET` (case, results, inbox, versions, Excel downloads, users) | 200 | 200 | 200 | 200 |
| A change to a case (assumption, evidence, suggestion, decision, version, actuals, imports, new case) | 401 | 401 | Saved, signed with the user's name | Saved, signed |
| `POST /api/users`, `DELETE /api/users/:id` | 401 | 401 | 403 | 201 / 200 |

## Business rules

1. **The name comes from the users table, never from the request.** The
   fields `changedBy`, `addedBy`, `proposedBy`, `decidedBy`, `recordedBy`
   and the `?by=` query leave the API. An accepted suggestion's **owner**
   stays in the request: the owner can be someone without a login.
2. **Reads need no signature.** Nothing is changed, the sign-in list must
   load before anyone is signed in, and Excel downloads are plain links
   that can't carry a header.
3. **Only the administrator adds or removes users** (403 otherwise).
4. **There is always a current administrator.** Removing the only one is a
   409. An administrator may remove themselves once there is another.
5. **A new user's id is readable and permanent:** "Ana Souza" becomes
   `ana-souza`; accents are dropped; a taken id (even a removed user's)
   gets `-2`, `-3`.
6. **Same name twice is a 409**, not a SQLite error.
7. **The MCP server keeps "Claude (MCP)"** as who proposed its
   suggestions: Claude isn't a user, and a person decides every one.
