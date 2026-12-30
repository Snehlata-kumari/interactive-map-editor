---
paths:
  - "templates/**"
  - "lib/templates/**"
  - "lib/{draft,draft-import,draft-client,project-init,template-data}.ts"
  - "lib/store/{draft-store,project-create}.ts"
  - "components/organisms/new-project/**"
  - "app/editor/**"
  - "app/api/drafts/**"
---

# Templates, drafts, making a project

- `templates/` is **this repo's own** (moved from the POC repo, which now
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
