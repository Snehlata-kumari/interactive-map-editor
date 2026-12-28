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

- `lib/store/` — where projects live: `ProjectStore` (`project-store.ts`:
  list / get / save with a base version / create / remove; versions travel as
  ETag / If-Match) and `FileStore` (`file-store.ts`, dev): id `current` =
  `data/project.json` (the open project), others `data/projects/<id>/project.json`
  (new ones) or `data/projects/<id>.json` (older ones, saved in place). A
  version is the hash of the file, so any change counts. A file is in the
  editor's format or the contract's; switching projects copies files as
  stored. The generators' command-line mode (`<scene id> --preview`) needs an
  editor-format open project and refuses a contract one.
- `contract/` — the project contract (the POC site's format), **copied** from
  `interactive-map-poc/contract` by `npm run contract:sync` (`-- --check`
  compares); never edit it here. `lib/contract-adapter.ts`: `fromContract` /
  `toContract(edited, base)` — the editor edits a contract file's geometry and
  writes back only what changed, by id; the rest stays as in the file
  (editor-only data in its `editor` field). `FileStore` does this for any
  stored file in that format, so `getProject()` / `/api/project` always give
  the editor's format. `npm run import-poc` brings a POC project in.
  `dataSource` (the client's units API) is edited in Import → Connect API
  (`connect-api-dialog.tsx`; guesses in `lib/units-setup.ts`, pure; read through
  `/api/units-preview`, dev only, with the contract's own `units-fetch.ts`). Never a
  token in a project file: it is `UNITS_API_TOKEN_<HOST>` in `.env.local`, per host so
  it can't go to another address. `ui` is edited in Project → Layout
  (`layout-section.tsx`, `lib/ui-layout.ts`: only differences are written).
  A scene's display settings (blink, rings, name cards, tint…) are `scene.look`
  (`lib/scene-look.ts`, edited in `scene-look-section.tsx`); absent = unknown, the base's stay.
  A new display option in the contract gets its control in the editor in the same change.
  `client-kit/` — the standard clients follow (API, workbook, file names): guides by
  hand, `workbooks/` and the OpenAPI file by `npm run kit:build` (a test fails while
  they're stale), checks in `lib/client-kit.ts`. One Unit ID everywhere = `unitRef`.
  `templates/` is **this repo's own** (moved from the POC repo, which now
  only knows the contract): schema `lib/templates/manifest.ts` (format 1.1:
  project / branding / settings fields with a `target` path in the project
  file, upload rules, shared-media kinds, `status`, `cover`, `example`;
  format 1.4: `side-view` / `day-film` / `night-film` assets and levels' `labelStyles`, written by
  `buildProject` only when filled in (a video's first frame is kept with the upload, `DraftFile.still`); format 1.5: slots' `page` (the villa / unit page, `pageOf`) and `landmark-icons` (a pin per file); format 1.2: `uiComponents`, plus a generated `schema.json`, `npm run templates:schema`),
  checked with each template's example project by `npm run templates:check`.
  `lib/templates/registry.ts` (server) loads the registry for `/api/templates`
  and the New project screens (`app/editor/new`, `/editor/new/<template>`,
  `/editor/templates/new`; components in `components/organisms/new-project/`,
  shell `components/templates/new-project-shell.tsx`); draft templates aren't offered.
  Drafts of new projects: `lib/draft.ts` (model + `checkDraft`, pure),
  `lib/store/draft-store.ts` (`data/drafts/<id>.json`, uploads
  `public/drafts/<id>/`, version check), `app/api/drafts` (dev only), form
  `app/editor/drafts/[id]` + `components/organisms/new-project/`. Entity ids
  are made once from the first name under the parent's id and never change.
  Shared media in a draft use the contract's own `resources` / `use` shape and
  `pickResource`; spreadsheet import is `lib/draft-import.ts` (pure, previewed
  in the form; `/api/drafts/<id>/sheet` only reads the file with `lib/sheet.ts`).
  Making the project: `lib/project-init.ts` (`buildProject`, pure: draft →
  contract v1 from the template) + `lib/store/project-create.ts` (copies
  files, validates, writes `data/projects/<slug>/`), `/api/drafts/<id>/create`.
  The form never calls those directly: `lib/draft-client.ts` does, or — on a
  deployed site / `?browser` (`storageFor`, pages render `StorageMode`) — keeps
  drafts and uploads in IndexedDB (`lib/browser-store.ts`), checks uploads with
  `lib/file-inspect.ts`, reads sheets with `lib/sheet-browser.ts` (parsing
  shared with the server in `lib/sheet-parse.ts`) and makes the project in the
  browser (same `buildProject` + contract check, then `fromContract`). A made
  project shares the draft's stored files, so they're deleted only when no
  project or draft refers to them.
  In the editor, a contract
  project carries `project.contract` (template, category / value definitions,
  entities, resources, `use`) and each outline `shape.data` (its categories
  except the scene's colour one, which stays `shape.category`; values,
  entity, `use`); of the definitions only option colours are edited there. `lib/template-data.ts`
  works out levels, fields, slots and checks from the manifest
  (`/api/templates`); the panels are `template-section.tsx` (Project tab)
  and `unit-data.tsx` (Inspector). Never branch on a template id.
  `GET /api/projects/<id>?format=contract` (read-only) serves a project in the
  contract's format for the POC site's `/preview/<id>`: as stored, or an editor
  project through `toPreviewContract` (one-way, for viewing).
- Groups of pins (amenities, landmarks) are categories with an id `marker:<key>` = the
  contract's `markerCategories` (`lib/amenities.ts`). Routes are `line` shapes with a `route`
  = `scene.routes`; `useHistory(…, attachAll)` keeps their ends on their places after every
  edit (`lib/routes.ts`). Landmark / colour sheets: `lib/landmark-sheet.ts`.
- `app/api/*` — `project` (GET with ETag; PUT = Save, If-Match), `upload`, `generate` (runs a
  generator script), `projects` (new / open; others wait in `data/projects/`),
  `import-facilities`, `plot-details`. All writes are **dev only**
  (`NODE_ENV === "development"` check) — keep it that way for new write routes.
  Exception: `generate` (+ `generate/upload`, Vercel Blob) and
  `import-facilities` also run hosted — they write nothing, and only read
  public/ / run poppler in dev; hosted, the browser sends the files (the GIS
  import reads the PDF in the browser with pdf.js, `lib/gis-import.ts`) and
  stores the result. The generators are spawned, so `next.config.ts`
  `outputFileTracingIncludes` ships them and their packages with the routes.
- Hosted editor (production, or `/editor?browser` in dev): `components/templates/editor/browser-editor.tsx`
  + `lib/browser-store.ts` — projects and images in IndexedDB, images referenced
  as `local:<id>`. **Load every image through `imageUrl(src)`**; branch on
  `editorStorage()` for anything that would call a write API. `/preview` = the
  viewer over the browser-saved project. On a browser's first visit the hosted
  editor copies the repo's `data/projects/*` into it once (`addSiteProjects`,
  via read-only `GET /api/projects?name=`; the files ship with that route).
- "View on POC" (`lib/publish.ts`): the hosted editor sends the project (contract format)
  and its files to Vercel Blob; the POC site's `/preview/live-<hash of the browser's key>`
  reads them through `GET /api/projects/<id>` and `/published/…`. These are the hosted write
  routes, each limited to the key's own folder. A browser project keeps the full contract
  file it came from (`Project.baseId` → `baseOf`): convert with `toContract(p, await baseOf(p))`.
- `components/` follows **atomic design** — a layer may import only from the
  layers below it (enforced by ESLint `no-restricted-imports`):
  - `atoms/` — smallest pieces, no composition: `styles.ts` (all Tailwind class
    recipes — restyle the app there), `spinner`, `skeleton`, `badge`, `kbd`,
    `hint`, `close-button`, `switch`, `pin-icon`, `copy-button`.
  - `molecules/` — small compositions of atoms: `field`, `section`,
    `panel-tabs`, `tooltip`, `toast`, `file-picker`, `notice`, `check-row`,
    `slider`, `panel-header`, `error-state`, `doc-blocks`, `label-tip` (a label
    with a hover tip; `Field` takes `help`)…
  - `organisms/` — self-contained features: `editor/` (canvas, `top-bar`,
    floating tools, project / shape panels, tool panels, dialogs, the
    "What next?" checklist `next-steps` over `lib/next-steps.ts`), `viewer/` (`interactive-map(.server|.client)`,
    `scene-viewer`, `shape-layer`, `details-card`), `common/` (`modal`, `dialog-shell`).
  - `templates/` — page-level shells that own state and layout: `editor/editor.tsx`
    (state, history, toolbar, shortcuts) + its browser / files wrappers,
    `docs-shell`, `editor-skeleton`.
  - Pages are `app/`. New UI: reuse an existing atom / molecule first; put a new
    piece in the lowest layer that fits; import with the `@/components/<layer>/…` alias.
- `lib/` — geometry, `affine`/`warp`/`auto-align` (placement), `trace` (wand /
  auto-detect, browser), `svg-export`, `contentful` + `sheet` (server-only).
- `scripts/*.mjs` — Node image-processing generators (plots, areas, lines,
  amenities, GIS facility import), shared placement fine-tuning in
  `scripts/lib/placement.mjs`. The four `*-from-reference` generators take
  `--scene-file in.json --out out.json` (used by `/api/generate`) or a scene id
  with `--preview`; `import-facilities.mjs` takes its own file arguments (README).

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
