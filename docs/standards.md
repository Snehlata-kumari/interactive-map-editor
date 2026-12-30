# Coding standards (this repo)

Adapted from the team's "Next.js Project Standards". Applies to new and changed code.

## Rules in force
- Routes are thin: `app/` loads data and renders; UI and logic live in `components/` and `lib/`.
- Server components by default; `'use client'` as deep as possible.
- Client files never import a `server-only` module (types are fine). No secrets in `NEXT_PUBLIC_*`.
- Forms that submit: react-hook-form + a yup schema (`lib/form-schemas.ts`, `FormInput` / `AuthForm`).
  Panels that save as you type stay controlled.
- Route handlers: validate body and query with yup (`readJson` / `readForm` in `lib/request-input.ts`,
  schemas in `lib/request-schemas.ts`), catch errors, answer `{ error }`,
  never pass on raw upstream errors. Authorization is checked on the server.
- Reuse before creating. Shared UI goes in the lowest atomic layer that fits.
- A component with several visual states keeps its class variants in one map, not ternary chains.
- Colours, fonts, shadows, spacing: `@theme` tokens and the Tailwind scale only. No hex / rgb, no
  `white` / `black` / palette classes (`on-fill`, `shade`), no `text-[…]`, `shadow-[…]`, `rounded-[…]` or `z-[…]`.
  Arbitrary layout sizes only when the scale has no equivalent. Colours saved as data: `lib/colours.ts`.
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
| zod | yup (the contract and templates keep zod) |

The restructuring is phase 4 of `docs/proposal-editor-backend.md`.

## Structure check
`npm run check:structure` fails only on violations **added** since
`scripts/structure-baseline.txt`. After fixing old ones: `npm run check:structure -- --update`.
