# engineering/

How we build what `definitions/` says to build.

| Folder | What goes in |
|---|---|
| `tech_specs/` | Plans that turn an approved PRD into code, following an adapted AWS AI-DLC flow. Also holds the technical decision log (`decisions.md`). |
| `codebase/` | The application source code. Its `README.md` documents the code structure and tech stack. |
| `test/` | Vitest tests. The folder layout mirrors `codebase/`. |

The project root for the code (where `package.json` will live) is still to be
decided when we scaffold the project. The likely place is `engineering/`, so
that `codebase/` and `test/` sit side by side under one `package.json`.
