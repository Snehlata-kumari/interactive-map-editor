# Coding standards (this repo)

Adapted from the team's "Next.js Project Standards". Applies to new and changed code.

## Rules in force
- Routes are thin: `app/` loads data and renders; UI and logic live in `components/` and `lib/`.
- Server components by default; `'use client'` as deep as possible.
- Client files never import a `server-only` module (types are fine). No secrets in `NEXT_PUBLIC_*`.
- Route handlers: validate body and query with zod, catch errors, answer `{ error }`,
  never pass on raw upstream errors. Authorization is checked on the server.
- Reuse before creating. Shared UI goes in the lowest atomic layer that fits.
- A component with several visual states keeps its class variants in one map, not ternary chains.
- Colours, fonts, spacing: `@theme` tokens only. No hex / rgb in components.
- No `any`, `console.log` (one server logger is fine), dead code or unexplained `@ts-ignore`.
  Split components over ~200 lines when you work on them.
- Inputs have labels, icon buttons `aria-label`, real `<button>` / `<a>`, visible focus,
  loading / empty / error states, WCAG AA contrast.
- Filters and the open scene belong in the URL.
- Names: route folders kebab-case, constants UPPER_SNAKE, booleans `is/has/can`,
  handlers `handleX` / `onX`. Conventional Commits, no AI attribution.
- Done = type-check, lint, test, check:structure (and build when routes or config change).

## Where this repo differs (existing pattern wins until changed on purpose)
| Guide | Here |
|---|---|
| `src/` + `features/` | root `app/`, `components/`, `lib/` |
| `PascalCase/PascalCase.tsx`, default export | `kebab-case.tsx`, named export |
| `useX.ts` | `lib/use-x.ts` |
| `Typography` component | recipes in `components/atoms/styles.ts` |
| Prettier, husky, commitlint | not installed |
| `next/image` | `<img>` for canvas and browser-stored (`local:`) images |
| react-hook-form | own controlled forms |

The restructuring is phase 4 of `docs/proposal-editor-backend.md`.

## Structure check
`npm run check:structure` fails only on violations **added** since
`scripts/structure-baseline.txt`. After fixing old ones: `npm run check:structure -- --update`.
