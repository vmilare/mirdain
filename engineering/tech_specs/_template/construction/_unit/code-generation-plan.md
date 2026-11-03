# Code-generation plan: <unit name>

AI-DLC stage 3.5. In learning mode, **the user types the code**. Claude
explains each step beforehand and reviews it afterwards.

## Steps

Each step introduces at most one new concept. Tick a step when it's typed,
reviewed and its test passes.

### Step 1: `<path/to/file.ts>`
- [ ] Done
- **Purpose:** what this file does and why it exists
- **Structure:** its main parts (types, functions, exports)
- **New concept:** for example, `interface`
- **Python comparison:** for example, a `dataclass` or `TypedDict`
- **Test:** `test/<path>.test.ts`, covering which rule or example from the
  functional design

### Step 2: ...
