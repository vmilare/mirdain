# Units of work

AI-DLC stage 2.7: Units Generation. In AI-DLC this is three files
(`unit-of-work.md`, `unit-of-work-dependency.md` and
`unit-of-work-story-map.md`). We merge them into one.

A unit is a slice that can be designed, built and tested on its own. Keep units
small: one new TypeScript concept per unit, where possible.

## Units

| Unit | Kind | What it does | Stories |
|---|---|---|---|
| | model / ui / library | | S? |

**Kind** (adapted from AI-DLC):
- `model`: pure financial logic, with unit tests required
- `ui`: React screens and components
- `library`: shared helpers, such as money and formatting

## Dependencies

Which unit needs which. Build a unit only after the units it depends on.

```
unit-a  ->  unit-b  ->  unit-c
```
