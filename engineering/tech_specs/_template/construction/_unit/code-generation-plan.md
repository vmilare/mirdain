# Code-generation plan: <unit name>

AI-DLC stage 3.5. Claude writes the code and its tests, one step at a time.
Each step introduces at most one new concept, which goes into the day's
learning log (`learnings/learning_log_YYYY-MM-DD.md`). If the user wants to
type a step themselves, mark it **(user types)**.

## Steps

Tick a step when its code is written, its test passes, `npm run typecheck`
is clean, and its concept is in the learning log.

### Step 1: `<path/to/file.ts>`
- [ ] Done
- **Purpose:** what this file does and why it exists
- **Structure:** its main parts (types, functions, exports)
- **New concept:** for example, `interface`. Link the earlier log if it's
  already covered.
- **Python comparison:** for example, a `dataclass` or `TypedDict`
- **Test:** `<path/to/file>.test.ts`, next to the file, covering which rule
  or example from the functional design

### Step 2: ...
