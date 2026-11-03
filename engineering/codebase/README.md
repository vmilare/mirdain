# codebase/

The application source code. There's no code yet: the project hasn't been
scaffolded. Each section below grows as decisions are made, and every decision
is recorded in `../tech_specs/decisions.md`.

## Tech stack

| Layer | Choice | Python equivalent | Status |
|---|---|---|---|
| Language | TypeScript | Python with type hints, but checked before running | Decided |
| UI | React | No direct equivalent (closest: a template engine plus JS) | Decided |
| Tests | Vitest | pytest | Decided |
| Package manager | npm (assumed, not decided) | pip | Open |
| Build tool / dev server | — | — | Open |
| Money / decimal library | — | `decimal.Decimal` | Open |
| Storage | browser storage or local server + SQLite | `sqlite3` | Open |
| i18n library | — | `gettext` / Babel | Open |
| Hosting | — | — | Open |

## Planned structure

Draft. It's confirmed when we scaffold.

```
codebase/
  config/
    app.ts          APP_NAME: the only place the product name appears
  model/            Pure financial model. No I/O, no dates, no randomness
  i18n/             Translation files: en, pt-BR
  ui/               React components and screens
```

The rule that matters most: **`model/` never imports from `ui/`**, and never
does network, date or random calls (Tenet 1). Everything else can depend on
`model/`, and the model depends on nothing.
