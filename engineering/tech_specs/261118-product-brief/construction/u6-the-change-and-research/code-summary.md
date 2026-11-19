# Code summary: U6 the change and research

## What was built

- **The change:**
  - screens in order: thumbnail (opens the file), caption saved when changed, up and down, remove (hidden, not deleted);
  - "Add a screen" opens the file picker through a hidden input (`useRef`);
  - or a short description: the brief's `change` answer, with history;
  - with neither, it says "Not provided. The analyst will assume."
- **Research:** files with an editable title, a link to open them, remove, and "Attach a file". Accepted types are listed.
- **Findings:** the case's pending evidence proposals, with reference, type and assumption. "Adopt as evidence" accepts the proposal with the signed-in user as owner; "Dismiss" rejects it.

## Traceability

| Requirement | Where |
|---|---|
| FR8 screens | `BriefFiles.tsx` (`ChangeSection`, `ScreenItem`) |
| FR9 research | `ResearchSection`, `ResearchItem` |
| FR12 findings | `Findings`, `FindingCard` |

## Decisions

- **Findings are listed for the whole case**, not under each file: a proposal names its file in the reference ("Survey, p. 14"), and matching reference text to file titles would be guesswork.
