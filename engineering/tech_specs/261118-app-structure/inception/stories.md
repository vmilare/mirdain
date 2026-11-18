# User stories

AI-DLC stage 2.4: User Stories.

Personas from `definitions/03-ideation/1-target-customer.md`: the PM (user),
the Head of Product (champion) and FP&A. Names from the approved mock and the
demo: Ana Souza (PM), Rafael Costa (Head of Product), Carla Mendes (FP&A, the
administrator).

## S1: Sign in as myself

As a PM, I want to sign in by picking my name, so that every change I make
is recorded under my name and not one I typed.

**Covers:** FR4, FR5

**Acceptance criteria:**
- Given the app at `/app` with no one signed in, when it opens, then it
  shows Carla, Ana and Rafael, and no other page.
- Given Ana is signed in, when she changes an assumption, then its history
  shows "Ana Souza" and today's date.
- Given a request without a user id, when it reaches the API, then the
  answer is 401 and nothing is saved.
- Given Ana signs out, when the app reloads, then it shows the list again.

## S2: Manage who has access

As FP&A and the administrator, I want to add and remove users, so that only
the people working on our cases can sign in.

**Covers:** FR2, FR6, FR10

**Acceptance criteria:**
- Given Carla is signed in, when she adds "Bruno Lima" as a member on the
  Company page, then Bruno appears in the users list and on the sign-in
  list.
- Given Carla removes Bruno, then he leaves both lists, and any change he
  made still shows "Bruno Lima".
- Given Ana is signed in, when she opens the Company page, then she sees the
  users but no add or remove buttons, and the API refuses her with 403 if
  she tries.
- Given Carla is the only administrator, when anyone tries to remove her,
  then it is refused with a message saying why.

## S3: Find my way around the company

As a Head of Product, I want the company, its products and each product's
features in one sidebar, so that I see what every PM is proposing for the
same product.

**Covers:** FR7, FR8, FR10

**Acceptance criteria:**
- Given Rafael is signed in, then the sidebar shows Company, Products, and
  Digital account and Partner credit with their features under each.
- Given Rafael opens Digital account, then the address is
  `/app/products/<id>`, and the browser's back button returns to where he
  was.
- Given any page, then Company and every product are one click away.

## S4: Propose a feature on a product

As a PM, I want to add a feature to an existing product, so that its case
starts from what we know about that product.

**Covers:** FR9, FR11

**Acceptance criteria:**
- Given Ana is on Digital account, when she adds "Pix through the chatbot"
  with a description, then she lands on the feature's page, the journey
  steps are visible, and its status is "idea" with today's date and her
  name.
- Given the case can't be created, then the feature isn't created either.
- Given the feature exists, then it appears under Digital account in the
  sidebar and on the product page.

## S5: See where every initiative stands

As a Head of Product, I want each feature to show where it is between idea
and the CFO's approval, so that I know which ones are close to a decision.

**Covers:** FR11

**Acceptance criteria:**
- Given the Pix feature is at "brief", then its page and Digital account's
  page show "brief" and the date it got there.
- Given Ana moves it to "lever map", then the status shows "lever map",
  today's date and her name, and the earlier step is still in its history.
- Given Carla records "approved by the CFO", then the status shows it with
  her name.

## S6: Know the product's numbers before proposing a change

As a PM, I want to see my product's key numbers today, so that I know the
baseline my feature has to beat.

**Covers:** FR12, FR13, FR14

**Acceptance criteria:**
- Given Digital account has 12 months of inputs, then its page shows, for
  the latest month, new users, churned users and NPS with their source, and
  revenue per user, LTV and CAC computed by the model.
- Given Ana opens the LTV card, then it shows the formula and the inputs it
  used (margin, retention, discount rate, horizon).
- Given a month without acquisition spend, then CAC says which input is
  missing instead of showing a number.

## S7: Claude finds the feature's case

As a PM working with Claude, I want Claude to find the feature I'm talking
about, so that I don't have to paste ids.

**Covers:** FR15

**Acceptance criteria:**
- Given the MCP server, when Claude calls `list_portfolio`, then it gets
  Tarumã, its two products, and the Pix feature with its case id and step.
- Given that case id, when Claude calls the existing tools, then they work
  as before.
