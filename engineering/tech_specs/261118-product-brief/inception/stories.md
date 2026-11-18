# User stories

AI-DLC stage 2.4: User Stories.

Personas from `definitions/03-ideation/1-target-customer.md`. Names from the
approved mock and the demo: Ana Souza (PM), Rafael Costa (Head of Product,
PM role), Carla Mendes (FP&A, Finance role). The analyst is Claude, in Ana's
own Claude, through our MCP server.

## S1: Start from one sentence

As a PM, I want to register a feature in one sentence and land on its
brief, so that I can start before I have all the answers.

**Covers:** FR1

**Acceptance criteria:**
- Given Ana on Features › New feature, when she saves "Pix through the
  chatbot" on Digital account, then the app opens that feature's brief.

## S2: Don't retype what the company knows

As a PM, I want the brief to show what the company and the product already
know, so that I don't retype it.

**Covers:** FR4

**Acceptance criteria:**
- Given the Pix feature's brief, when it opens, then it shows Tarumã, the
  digital account and its latest metrics with their source chips, read-only.
- Given a figure that company setup will provide, when setup hasn't run,
  then it says "standard template".

## S3: Answer the core, roughly

As a PM, I want to answer five short questions, so that the case starts in
Finance's terms, and I want every earlier answer kept, so that I can show
how the idea changed.

**Covers:** FR2, FR3

**Acceptance criteria:**
- Given an empty brief, when Ana saves a one-line answer for the need,
  then it shows, with her name and today's date.
- Given a saved answer, when Ana changes it, then "History" shows the old
  text with her name and date.
- Given the ask "one squad, about six months", when it's saved, then the
  case's numbers don't change.

## S4: Finance sets the bar

As Finance, I want to set the company's payback bar once, so that every
feature is judged against the same perimeter.

**Covers:** FR5, FR7

**Acceptance criteria:**
- Given Carla on Company › Goals, when she sets 12 months, then every
  feature's brief shows "Payback ≤ 12 months, from company goals, set by
  Carla Mendes", and the Pix case is judged against month 12.
- Given Ana, when she tries to set it, then she can't (no control; 403 from
  the API).
- Given no company bar, when Ana types 18 months, then the brief labels it
  "my estimate" and the case uses it.

## S5: Ask for an exception

As a PM, I want to ask Finance for a different bar with a reason, so that a
feature with a longer payoff gets a fair hearing; and as Finance, I want to
decide it, so that the bar stays ours.

**Covers:** FR6, FR7

**Acceptance criteria:**
- Given the company bar of 12, when Ana requests 18 months with a reason,
  then the brief says it waits for Finance, and the case still uses 12.
- Given that request, when Carla approves it, then the case uses 18, and
  the brief shows both bars and "approved by Carla Mendes" with the date.
- Given a waiting request, when Ana tries to approve it, then she can't.
- Given a rejection, when Ana opens the brief, then it shows the reason and
  the bar stays 12.

## S6: Show the change in as few screens as possible

As a PM, I want to attach one or two screens with captions, in order, so
that the analyst sees what changes without me exporting a whole flow.

**Covers:** FR8, FR10

**Acceptance criteria:**
- Given the brief, when Ana attaches the chatbot screen with "The assistant
  drafts the Pix", then it shows as Screen 1 with its caption.
- Given two screens, when she moves the second up, then the order changes.
- Given a file that isn't PNG or JPEG, renamed `.png`, when she uploads it,
  then it's refused with a message saying what's accepted.
- Given no screens and no description, then the section says "Not
  provided. The analyst will assume."

## S7: Attach research and get findings

As a PM, I want to attach the research I have and see what the analyst
found in it, with the page, so that the case uses it as evidence I adopted.

**Covers:** FR9, FR11, FR12

**Acceptance criteria:**
- Given the brief, when Ana attaches the survey, then it's listed with its
  title, and Claude can read it through `get_attachment`.
- Given Claude proposes "31% of chatbot users say they would send a Pix by
  chat" with "Survey, p. 14", then it shows under the survey with Adopt and
  Dismiss, and adopting makes it evidence owned by Ana.
- Given a PDF, when Claude can't read it, then `get_attachment` says so and
  the brief notes it.

## S8: Know what's still missing

As a PM, I want a list of what's still missing, why it matters and how to
fill it, so that I know what to find out next.

**Covers:** FR13, FR14

**Acceptance criteria:**
- Given a brief with an empty answer, then the list starts with it.
- Given Claude proposes the gap "Retention evidence", when Ana accepts it,
  then it joins the list with its why and how.
- Given the Tarumã brief after Claude's pass, then the list shows at least
  three gaps, retention evidence first among the analyst's.
- Given a gap Ana marks done, then it stays, struck through.

## S9: One more screen, only when it matters

As a PM, I want the analyst to ask for another screen only when a step it
can't see would change an assumption, so that I attach as little as
possible.

**Covers:** FR13, FR14

**Acceptance criteria:**
- Given one screen of the chatbot drafting a Pix, when Claude proposes a
  screen request for the confirmation step tied to adoption, then the brief
  shows it with Attach screen, Not designed yet and Dismiss.
- Given that request, when Ana attaches the confirmation screen, then the
  request closes.
- Given "Not designed yet", then the request closes and the brief notes
  "Confirmation step assumed", labelled as an assumption.

## S10: The demo doesn't depend on Claude

As the founder presenting, I want the brief to work without Claude and the
findings and gaps to be ready if Claude fails, so that the demo can't stall.

**Covers:** FR16

**Acceptance criteria:**
- Given `npm run demo`, then Carla is Finance with a 12-month bar, and the
  Pix feature has an empty brief ready to fill.
- Given the fallback, when it's loaded, then the survey's findings and the
  four gaps of the mock wait as proposals.
