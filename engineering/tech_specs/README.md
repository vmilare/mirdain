# tech_specs/

Tech specs follow an **adapted** version of AWS's AI-Driven Development
Lifecycle (AI-DLC), from
[awslabs/aidlc-workflows](https://github.com/awslabs/aidlc-workflows). We use
its structure and file names as plain Markdown templates. We don't install the
framework itself (see `definitions/02-workplan/decision-log.md`, 2026-11-03).

## Core ideas we keep from AI-DLC

- **Intent:** one piece of work with its own folder. For us, one intent equals
  one approved PRD.
- **Phases with approval gates:** each stage ends with a human approval before
  the next one starts. This matches our tenet "AI suggests, humans decide".
- **Unit of work:** a slice of the intent that can be designed, built and
  tested on its own.
- **Bolt:** a short delivery iteration that covers one or more units. It
  replaces the "sprint". For us, a bolt is a few days of work.
- **A state file** (`aidlc-state.md`) records where the intent stands.

## How AI-DLC maps to this project

| AI-DLC phase | AI-DLC stages | Where it lives for us |
|---|---|---|
| 1. Ideation | Intent capture, market research, feasibility, scope, mockups | `definitions/` (problem statement, research, pyramid, PRDs) |
| 2. Inception | Requirements, user stories, domain design, **units generation**, **delivery planning** | `tech_specs/<intent>/inception/` |
| 3. Construction | Per unit: **functional design**, NFRs, **code generation**. Then **build and test** once. | `tech_specs/<intent>/construction/` |
| 4. Operation | Deployment, observability, incident response… | Skipped until hosting is decided |

Stages we skip for now, because a single-user demo doesn't need them: team
formation, practices discovery, reverse engineering, NFR and infrastructure
design, contract design, CI pipeline, and all of Operation. Add them back when
they become relevant.

## Learning-mode adaptation

In AI-DLC, "Code Generation" means the agent writes the code. Here,
`code-generation-plan.md` is a **plan for the user to type the code**. For each
file it lists the purpose, the structure, the new TypeScript concepts involved
and the Python comparison. Claude reviews the result afterwards (see "How we
work" in `CLAUDE.md`).

## Starting a new intent

1. Copy `_template/` to `YYMMDD-short-label/`, for example
   `261117-assumption-register/`. That's the AI-DLC naming style.
2. Fill `aidlc-state.md` with the PRD link.
3. Work through the stages in order. Mark each one approved in
   `aidlc-state.md` before moving on.

## Files

```
tech_specs/
  decisions.md                  Technical decision log (ADRs), for every intent
  _template/
    aidlc-state.md              Progress and approval gates
    inception/
      requirements.md           Technical requirements derived from the PRD
      stories.md                User stories with acceptance criteria
      unit-of-work.md           Units, their dependencies, story mapping
      bolt-plan.md              Which units go in which bolt, Definition of Done
    construction/
      build-and-test.md         Run once after all units: how to build, test results
      _unit/                    Copy once per unit, renamed to the unit's name
        functional-design.md    Entities, business rules, behavior
        code-generation-plan.md Files to write, in order, with concepts to learn
        unit-test-instructions.md  What to test and how
        code-summary.md         What was built, and the traceability to requirements
```
