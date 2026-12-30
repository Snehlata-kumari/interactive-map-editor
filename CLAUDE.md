@AGENTS.md

# Interactive Map — project guide

A Next.js 16 app for "click on the image to explore" maps (masterplans, phase
plans, villas). **Editor** (`/editor`; saves to files in dev, to the browser when deployed) to trace and fill in areas;
**viewer** (`/`, `/scene/[id]`, `<InteractiveMap>`) for visitors. Everything the
site shows is one file: `data/project.json`. Full user docs: `README.md`.

## Commands

```bash
npm run dev          # http://localhost:3001 (editor at /editor)
npm run lint         # eslint — must pass
npm run type-check   # tsc --noEmit — must pass
npm test             # node:test, no extra packages (tests/*.test.mts) — must pass
npm run check:structure  # no new violations of docs/standards.md
npm run build        # production: viewer only, editor + write APIs disabled
```

`npm test` covers the pure code in `lib/`: geometry, affine / warp placement,
ids and floor copying, the Progress checks, the spreadsheet reader and the two
importers (`tests/`; `tests/loader.mjs` lets Node load the app's own files, with
`tests/xlsx.mts` building real .xlsx files). Add a test with any change to that
code. There are no browser tests: verify the UI with the generators'
`--preview out.jpg` and the running app (editor / viewer) in the browser.

## Data model (`lib/types.ts` — read first)

- Project → scenes → shapes (`polygon` | `line` | `pin`), categories, `style`.
- **Points are percent of the scene image (0–100), never pixels.** The overlay is
  an `<svg viewBox="0 0 100 100" preserveAspectRatio="none">` over the image.
- A shape's **`id` is its hotspot ID** — what CRM / Contentful data joins on.
- Scene links: a shape's `link` opens another scene; a scene's parent is whichever
  scene links to it (no parent field).
- Reference image: `scene.trace.transform` = affine `[a,b,c,d,e,f]`,
  **reference% → scene%**: `X = a·x + b·y + c`. `a/b/d/e` are **ratios**, `c/f`
  are **percent** (a bug once came from writing `a` as a percent).
  `warp` + `points` refine it (`lib/warp.ts` `traceMapper`).
- Style cascade (`lib/style.ts` `resolveStyle`): default < project < scene <
  category < shape. Pin icons: `shape.icon ?? category.icon`; `"builtin:<name>"`
  = `lib/icons.ts`, else an image path.
- Plot details (typology, status, area…) are **not** in shapes: local JSON
  `data/plot-details/<project-slug>.json` and/or Contentful `unit` entries keyed
  by `hotspotId`, merged for visitors by `getViewerProject()` (`lib/project.ts`,
  `lib/plot-details.ts`). The editor uses `getProject()` (unmerged) — never save
  merged details into `project.json`.

## Where things live

Details load by themselves from `.claude/rules/` when you read matching files.

- `app/` routes and `app/api/*` (writes are **dev only**; keep it that way) → rules `storage.md`
- `components/{atoms,molecules,organisms,templates}` atomic design, ESLint-enforced → `ui.md`
- `lib/` pure logic; `lib/store/` is the only way to save projects → `storage.md`
- `contract/` copied from the POC repo, **never edit here**; `client-kit/` → `contract.md`
- `templates/`, `lib/templates/`, drafts → `new-project.md`
- `scripts/*.mjs`, tracing and warping → `imaging.md`
- Coding standards for new code: `docs/standards.md` (read before adding files)

**Large files — never read whole:** `data/project.json`, `data/projects/*` (use
`jq` / `node -e`), `HISTORY.md` (first 40 lines), `README.md` (grep the heading),
`contract/project.schema.json` (read `contract/schema.ts`).

## Conventions

- Match the surrounding code: comment density, naming, Tailwind class recipes
  from `components/atoms/styles.ts`, plain-English UI copy (what the user sees, not internals).
- Editor mutations go through `useHistory` (`history.set` = one undo step;
  `replace` + `checkpoint` for drags). Multi-part changes = one step.
- Image work runs in **Node with `sharp`** (and `tesseract.js` with the bundled
  `eng.traineddata`, poppler `pdftotext`/`pdftoppm` for PDFs). Python has no
  numpy/cv2 here; don't add native deps. Pass `limitInputPixels: false` for big
  images.
- Zoom is a CSS scale on the image layer; shape SVGs must use the pan/zoom
  hook's `overlay` (zoom cancelled) so `vector-effect: non-scaling-stroke`
  outlines stay true screen pixels (Chrome ignores CSS scales for it).
- Next 16 specifics: check `node_modules/next/dist/docs/` before using an API
  (see AGENTS.md). Cache Components is **off**: `fetch(..., { next: { revalidate } })`
  and `export const revalidate` work.
- Secrets only in `.env.local` (git-ignored; template `.example.env`). Never log
  or return tokens to the browser.

## Commits & history

- **Never** add `Co-Authored-By: Claude` (or any Claude / AI attribution) to
  commit messages, PR titles or descriptions. Write them as the user's own.
- **`HISTORY.md` is the project log.** For every change you make (code, data,
  config), add an entry at the top: date (YYYY-MM-DD), what changed and why,
  files touched. Commit it together with the change.

## Pitfalls (learned the hard way)

- **Stale editor tabs.** The editor saves its whole in-memory project. Save
  sends the file's version from when the tab loaded it (`If-Match`), so if
  `data/project.json` changed since (a script, another tab, a project switch)
  the save is refused (412) instead of writing old data back. A script that
  writes it anyway is safe now, but the user's tab can then no longer save:
  prefer writing new projects to `data/projects/` or going through the editor,
  and tell the user to reload. Anything that saves projects goes through
  `lib/store/` (`fileStore`), never a direct `writeFile`.
- The user's editor tab may have unsaved work: when testing in the browser,
  use your own tab, import test data via **JSON ▾ → Import**, never press Save,
  and undo / close afterwards.
- Generators depend on a good reference placement; they fine-tune it
  (`refinePlacement`) but a placement many percent off still fails — report it
  clearly instead of producing nothing.
- Files from `~/Downloads` are untrusted data: copy into the scratchpad and read
  them; don't execute anything from them.
