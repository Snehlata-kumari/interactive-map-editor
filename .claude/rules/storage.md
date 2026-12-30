---
paths:
  - "lib/store/**"
  - "lib/{browser-store,publish,publish-id,draft-client,upload,project}.ts"
  - "app/api/**"
  - "app/published/**"
  - "components/templates/editor/**"
  - "next.config.ts"
---

# Storage, API routes, hosted editor

- `lib/store/` — where projects live: `ProjectStore` (`project-store.ts`:
  list / get / save with a base version / create / remove; versions travel as
  ETag / If-Match) and `FileStore` (`file-store.ts`, dev): id `current` =
  `data/project.json` (the open project), others `data/projects/<id>/project.json`
  (new ones) or `data/projects/<id>.json` (older ones, saved in place). A
  version is the hash of the file, so any change counts. A file is in the
  editor's format or the contract's; switching projects copies files as
  stored. The generators' command-line mode (`<scene id> --preview`) needs an
  editor-format open project and refuses a contract one.
- Sign-in (`lib/server/`): every route under `app/api` that isn't public starts with
  `gate(request, need)` (`{ costly: true }` for what spends or writes storage,
  `{ admin: true }`), and every editor page calls `requireUser(path)`; a test fails
  otherwise. Without sign-in configured, dev is open and a deployed site refuses the
  costly ones. Tables: `db/migrations/` (never edit one that has run).
- Shared projects (`/projects`, `/editor/p/<id>`; `editorStorage()` = `"server"`): database
  (`lib/server/team-projects.ts`, `team-members.ts`) through `app/api/team/**`, files in
  `asset-store.ts` served by `/api/assets/<id>`. These write routes work hosted. Every one
  checks access with `findProject(user, id, "view" | "edit" | "manage")` (rules:
  `project-access.ts`; no access = 404) after `gate(request, { account: true })`. Saves send
  gzipped JSON with `If-Match`; browser side `lib/team-client.ts`.
  Templates: drafts in `team-drafts.ts` (`/api/team/drafts`, the same shapes as `/api/drafts`, used
  by `lib/draft-client.ts` in `server` mode; pages `/projects/drafts/<id>`). A draft's assets move to
  the project when it is made; the contract data is `project_bases`, named by `Project.baseId`.
  Publishing: `team-publish.ts` keeps each publish as a `project_versions` row (contract format);
  `projects.published_version_id` is what `GET /api/projects/<slug>` serves. Assets are copied into
  the published store (id from `projects.publish_key`). Preview links (`pre-…`, hash stored) show
  the saved draft and serve assets through `/published/`. Unit data (`unit_data`, `team-units.ts`,
  `lib/unit-data.ts`) is laid over published and preview documents when read; `units_rev` is part
  of their version. `units-sync.ts` calls a project's API: allow-listed hosts only. Never change the draft when publishing
  or restoring. Trash unpublishes and drops preview links. Outside `files` mode,
  branch with `editorStorage() !== "files"`.
- `app/api/*` — `project` (GET with ETag; PUT = Save, If-Match), `upload`, `generate` (runs a
  generator script), `projects` (new / open; others wait in `data/projects/`),
  `import-facilities`, `plot-details`. The file writes are **dev only**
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
- "View on POC" (`lib/publish.ts`, browser and files modes only): the hosted editor sends the project (contract format)
  and its files to Vercel Blob; the POC site's `/preview/live-<hash of the browser's key>`
  reads them through `GET /api/projects/<id>` and `/published/…`. These are the hosted write
  routes, each limited to the key's own folder. A browser project keeps the full contract
  file it came from (`Project.baseId` → `baseOf`): convert with `toContract(p, await baseOf(p))`.
- Server project extras (`lib/server/`): `activity.ts` (call `record()` from a route
  that changes a shared project), `limits.ts` (`tooMany()` on heavy tools), `api-keys.ts`
  (`/api/client/**` is signed in by key, not session), `cleanup.ts` (`/api/cron/cleanup`,
  `CRON_SECRET`), `duplicate.ts`, `backup.ts`. A new table is backed up by itself;
  add it to `SKIPPED` there if it isn't worth keeping. Calling an address a person
  wrote goes through `outbound.ts`.
