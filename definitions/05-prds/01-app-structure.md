# PRD 01: App structure

- **Status:** draft
- **Feature:** F29 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N6 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** frame for all moments (0-5)
- **Demo plan:** stage 1 in `../02-workplan/demo-plan.md`
- **Mock:** pending (week 1 clickable mock)
- **Last updated:** 2026-11-03

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | Everyone who touches a case at the company: the PM who builds it, the Head of Product who reviews it, the CFO and FP&A who approve it. This is what they see when they open the app. |
| What is their problem or opportunity? | "Help me defend where each number comes from" (N2), and "compare my team's initiatives the same way" (N6). Today a business case is a file that lives in someone's drive. Nobody knows which version is current, who changed a number, or what else the team is proposing for the same product. |
| What is the most important benefit? | **One place where the company, its products and every initiative on them live together, and every change carries the name of the person who made it.** |
| How do we know what they need? | **Guess.** The founder's diagram (`PRD-Brief-Description.pdf`, 2026-11-03). Traceability (N2) and comparing initiatives (N6) are `untested`. Test: ask PMs where their last business case lives now, and who else has edited it. |
| What does the experience look like? | 1. The user logs in with their user and password. 2. **My Products** lists the company's products, each with a few KPIs and its features in progress. 3. They add a new product or a new feature on an existing one, which opens that feature's journey (brief, lever map, ideation, pitch). 4. **My Company** shows who the company is, its current projects and its current P&L. 5. **My Settings** holds their name, language, user and password. |

## 2. Press release

**Headline:** Case Lab puts every product bet, and every number behind it, in one place.

**Subheading:** For product and finance teams at Brazilian scale-ups: the
company, its products and every initiative on them, with a name on every
change.

**São Paulo, 2026-12-10.** Case Lab now opens on the company's own products.
Each product shows its key numbers and the initiatives being proposed for
it, and each initiative carries its full journey from first idea to the
pitch for the CFO. Every change is signed by the person who made it.

**The problem.** Business cases live in spreadsheets on someone's laptop.
When the CFO asks who set the churn assumption, or which version is the
latest, nobody is sure. And the Head of Product never sees, side by side,
what each PM is proposing for the same product.

**The solution.** Case Lab organizes the work the way the company is
organized: a company, its products, and the features proposed for each. Each
person logs in, so the app knows who entered, changed or approved each
number.

**Quote from us.** "A number with no name behind it is the first one a CFO
throws out. We wanted every number to have an owner from the first click."
(imagined), founder.

**How it works.** Log in. Open **My Products**, pick the digital account,
and add the feature you want to propose. The app walks you through the
journey. **My Company** keeps the company's details and current P&L in
one place for everyone.

**Quote from a customer.** "For the first time I can see what the other PMs
are proposing for my product before we all fight for the same squad."
(imagined), a Head of Product at a Brazilian scale-up.

**Get started.** Log in and add your first feature on one of your products.

## 3. FAQ

### Customer FAQ

- **Do I need to set up the company before anything else?** No. A product
  and a feature are enough to start. Company setup (PRD 02) makes the
  numbers fit your company, and the app tells you what it assumed until
  then.
- **Who can see my cases?** Everyone with a login at your company. There
  are no roles or permissions yet.
- **What does a product's dashboard show?** A few KPIs of the product as it
  is today (active customers, retention, revenue per customer), from your
  company setup or your baseline file, and the features proposed for it.
- **Can I move a feature to another product?** Not yet.
- **Where is my data?** On the computer running the app. Nothing is sent
  anywhere else.

### Internal FAQ

- **Why this, and why now?** Every other PRD hangs off this structure. A
  company with products and features is also how the demo audience thinks,
  and it makes the case for a company-wide product, not a one-off tool.
- **What's the riskiest assumption, and how do we test it this week?** That
  more than one person at a company opens the app at all. If only the PM
  uses it, login and products are overhead. Test: ask PMs who else touched
  their last case, and whether the CFO would log in or only read an export.
- **Which tenets are at stake, and how does this respect them?** Tenet 2
  (traceability) gets stronger: the owner of a change is the logged-in
  user. This reverses the 2026-10-17 decision "single user, no login"
  (decision log, 2026-11-03).
- **What's hardest to build, and does it fit the deadline?** Moving from
  "one case" to "company, products, features" touches storage, the API, the
  MCP tools and every screen. Login itself is small; the reshaping is not.
- **What are we choosing not to do?** Roles and permissions, more than one
  company, password recovery, hosting.
- **What would make us cut it?** If the reshaping eats the time for the
  lever map or value ideation, login is cut first and the name picker of
  today stays.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience understands the app is for the whole team, not one PM | At least one question about using it across a team | Questions after the demo |
| Customer conversations | PMs name other people who'd use it with them | 3 of 5 PMs name at least one colleague (Head of Product, FP&A) | Interview notes |
| After the demo | A company asks to try it with more than one person | 1 request | Follow-ups |

**Failure looks like:** PMs say they'd use it alone and send the CFO a file.
Then products and login stay, but the effort goes to the pitch exports
(PRD 06), and roles never get built.

---

# Part B: Definition

## 5. User stories

- As a PM, I want to log in with my own user, so that every change I make is
  recorded under my name.
- As a PM, I want to add a feature to an existing product, so that its case
  starts from what we already know about that product.
- As a PM, I want to see the KPIs of my product today, so that I know the
  baseline my feature has to beat.
- As a Head of Product, I want to see every feature proposed for a product,
  so that I can compare them before they compete for the same team.
- As a CFO, I want to see the company's current P&L next to the cases, so
  that I judge each case against the business as it is.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | Users log in with a user and password; the app shows who is logged in | must | A user can log in, log out, and can't open a page without logging in |
| R2 | Three main areas: My Products, My Company, My Settings | must | Each is one click from anywhere in the app |
| R3 | My Products lists products; each can be opened and managed (name, description) | must | A user can add, rename and open a product |
| R4 | A user can add a new feature to a product, or a new product; a feature opens its journey (brief, lever map, ideation, pitch) | must | Adding a feature lands on its brief, with the journey steps visible |
| R5 | Each product has a dashboard: a few KPIs of the product today and its features with their status | should | The digital account shows its KPIs and the Pix feature with its current step |
| R6 | My Company shows company info, current projects and the current P&L | must | After company setup, all three show; before, each says what's missing |
| R7 | My Settings: name, language (English / Portuguese), change password | must | Changing the language changes every label, number and date format |
| R8 | Every change in the app is recorded under the logged-in user | must | The history of any assumption shows the user's name, not a typed name |
| R9 | The look follows the vision: calm, one accent color, results always visible, light and dark | must | Matches the approved mock |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| User, products, features, company info | entered | The users |
| Product KPIs today | entered or computed | Company setup (PRD 02) or the baseline file; computed values come from the model |
| Current P&L | computed | The company profile (PRD 02) run by the model |
| Feature status (which journey step) | computed | Where the feature is in its journey |
| Current projects | entered | My Company |

- History is kept for every change, with the user and date.
- Money in BRL, rounded half-even only when shown. Both languages.
- **Terms (pt-BR):** My Products = *Meus produtos*; My Company = *Minha
  empresa*; My Settings = *Minhas configurações*; feature = *funcionalidade*;
  current P&L = *DRE atual*.

## 8. Out of scope and cut order

- **Not in this PRD:** roles and permissions, more than one company,
  password recovery, single sign-on, hosting, moving features between
  products, a portfolio comparison screen (F8).
- **If late, cut in this order:** product dashboard KPIs (R5) → current
  projects in My Company → login (R1, fall back to today's name picker,
  keeping R8 with the chosen name).

## 9. In the demo

- **Script beat:** the opening. "This is Tarumã's workspace." Log in as
  Ana Souza (PM), open My Products → Digital account, show its KPIs, add
  the feature "Pix through the chatbot".
- **What the audience sees:** a company with products and a feature being
  born, before any number is discussed.
- **If Claude, MCP or the web search fails:** nothing here depends on them.

## 10. Open questions

- Is a "product" always something the company sells, or can it be an
  internal platform (the chatbot itself)?
- Which three to five KPIs does a product dashboard show for a payment
  institution, and do they come from setup or from the baseline file?
- Does the CFO log in, or only receive the pitch (PRD 06)?

## Change log

- 2026-11-03: first draft, from the founder's journey diagram.
