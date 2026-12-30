# Editor backend: plan

Written 2026-12-26 as a plan; status as of 2026-12-28. **Built** on `feature/server-projects`,
except retiring browser-only mode. **Not merged or deployed** ([deploy.md](deploy.md) lists the
steps and what has never run for real). The text below is the original plan: where the code
differs, the notes under [Phases](#phases) say how, and sign-in is email and password with
Google optional.

**Goal:** a real backend for the editor. People sign in, create their own projects, work on
them from any computer, share them when they choose, and publish them to the application,
with history and recovery.

## Decisions

Defaults, used unless changed before phase 1.

| Topic | Decision |
|---|---|
| Where | Inside this Next app (route handlers), one repo and one deploy |
| Database | Neon Postgres, plain SQL with migration files; no ORM |
| Files | Vercel Blob, private store |
| Sign-in | Better Auth with Google; only allowed email addresses or domains |
| Ownership | A project belongs to the person who creates it |
| "The application" | The POC site, reading the same contract as today |

## What it does

- **Accounts:** sign in and out; an admin invites, disables and sets roles.
- **Projects:** create (blank, from a template, from GIS files), list, search, open, save,
  rename, duplicate, delete, restore from trash, import and export.
- **Sharing:** the owner gives a teammate view or edit access, and can hand over ownership.
- **Files:** upload images, videos, PDFs and models; reused when identical; cleaned up when
  nothing refers to them.
- **Publish:** draft and published are separate; version history; put an older version back;
  private preview link for the draft; unpublish.
- **Unit data:** price, status and area changed without opening the editor, by hand, from a
  spreadsheet, or from a client's units API.
- **Tools:** Generate, GIS import and spreadsheet reading, for signed-in people only.
- **Record:** who saved, published, shared or deleted what, and when.

## How it fits together

```
Browser (editor)  ──►  proxy.ts (signed in?)  ──►  app/api/*  (who may do this?)
                                                      │
                                          lib/server/<feature>  (rules, no HTTP)
                                                      │
                                   Postgres (documents)     Blob (files)
Application (POC site)  ──►  GET /api/projects/<slug>?format=contract  (published only)
```

The editor keeps talking to one interface, `ProjectStore` (`lib/store/project-store.ts`),
now backed by the database. Rules live in `lib/server/`, so they can be tested without HTTP.

## Who may do what

| Action | Owner | Editor (shared) | Viewer (shared) | Admin |
|---|---|---|---|---|
| Open, export | ✓ | ✓ | ✓ | ✓ |
| Edit, save, upload, run tools | ✓ | ✓ | – | ✓ |
| Publish, unpublish, restore a version | ✓ | ✓ | – | ✓ |
| Share, hand over, delete | ✓ | – | – | ✓ |
| Manage people | – | – | – | ✓ |

Anyone without access gets 404, not 403, so project names don't leak. Published projects are
public to read.

## Data

Better Auth creates its own user and session tables. `users` also has `role` (member / admin)
and `disabled`.

| Table | Main columns |
|---|---|
| `projects` | id, owner_id, slug (unique: it is in the published address), title, format (editor / contract), draft (jsonb), draft_version, published_version_id, updated_at, updated_by, deleted_at |
| `project_members` | project_id, user_id, role (editor / viewer) |
| `project_versions` | id, project_id, number, document (jsonb), note, published_by, published_at |
| `drafts` | id, owner_id, template_id, document (jsonb), version, updated_at |
| `assets` | id, project_id or draft_id, content_hash, blob_path, type, bytes, width, height, uploaded_by |
| `unit_data` | project_id, hotspot_id, status, price, area, extra (jsonb), source (manual / sheet / api), updated_by, updated_at |
| `preview_links` | token_hash, project_id, expires_at, created_by |
| `audit_log` | at, user_id, action, project_id, detail (jsonb) |

A project is one JSON document, because the editor loads, saves and undoes it as a whole.
`unit_data` is separate because it changes without anyone opening the editor.

## API

All under `/api`. Signed in unless marked public.

| Area | Routes |
|---|---|
| Sign-in | `/auth/*` (Better Auth), `GET /me` |
| People (admin) | `GET /users`, `POST /users/invite`, `PATCH /users/:id` |
| Projects | `GET/POST /projects` (mine, shared, trash, search), `GET/PUT/DELETE /projects/:id`, `POST /projects/:id/duplicate`, `…/restore`, `GET …/export`, `POST /projects/import` |
| Sharing | `GET/POST /projects/:id/members`, `PATCH/DELETE …/members/:userId`, `POST …/transfer` |
| Publish | `POST /projects/:id/publish`, `…/unpublish`, `GET …/versions`, `POST …/versions/:n/restore`, `POST/DELETE …/preview-links` |
| Files | `POST /assets/upload` (short-lived upload token), `POST /assets` (record it), `GET /assets/:id` |
| Unit data | `GET/PUT /projects/:id/units`, `PATCH …/units/:hotspotId`, `POST …/units/import` |
| New projects | `GET/POST /drafts`, `GET/PUT/DELETE /drafts/:id`, `…/files`, `…/sheet`, `…/create`, `GET /templates` |
| Tools | `POST /generate`, `POST /import-facilities`, `POST /sheet`, `POST /units-preview` |
| Public | `GET /projects/:slug?format=contract` and `?version` (published only), its files |

**Existing routes:** `/project` and `/upload` stay for local `files` mode only. `/publish/*`
("View on POC") is replaced by publish and preview links, then removed. `/plot-details` is
folded into unit data.

**Errors** are always `{ error, code }`: 400 bad request, 401 signed out, 404 missing or not
yours, 409 slug taken, 412 saved elsewhere since you opened it, 413 too big, 422 the project
doesn't pass validation, 429 too many requests.

## Behaviour that matters

- **Saving:** `If-Match` with `draft_version`; an old version is refused and nothing is
  overwritten. The editor offers to reload or save as a copy.
- **Publishing:** the draft is validated (`contract/validate.ts`), copied into a new version and
  `published_version_id` moves to it, in one transaction. Publishing never changes the draft.
- **Deleting:** goes to trash for 30 days, and is unpublished at once. A daily job then removes
  it and any file nothing refers to.
- **Large requests:** Vercel accepts 4.5 MB by default, so Save is compressed and files go from
  the browser straight to Blob.
- **Long jobs:** Generate and GIS import keep a 300-second limit; one at a time per person. A job
  queue only if real maps exceed that.
- **Offline or failed save:** the editor keeps the unsaved document in the browser and offers it
  again.

## Safety and operations

- Every route checks the session and the person's access to that project itself; `proxy.ts`
  is only the first gate. Every body is checked with zod.
- Uploads: allowed types and sizes only, checked on the server (`lib/file-inspect.ts`). SVG and
  other active files are served so they can't run scripts.
- `units-preview` calls outside addresses: it needs an allow-list and private-network blocking
  before it runs deployed.
- Rate limits on sign-in and tools. Secrets only in environment variables.
- Separate databases and Blob stores for local, preview and production.
- Database backups through Neon's restore window, plus a weekly export to Blob. Practise a
  restore once before relying on it.
- Error and request logs without tokens or document contents.

## Phases

Each is its own pull request and leaves the app working.

Phase 2 is built, with Phase 4's sharing and handover (not its activity list). Differences from
the plan: projects are addressed by id (no slug yet), routes are under `/api/team/projects`, there
is no duplicate, and deleted projects are cleared when someone next opens the list.

Built 26 Dec 2026: copying browser and site projects to the server and GIS import into
a shared project (phase 3), duplicate, the activity list (phase 4), the daily cleanup,
backups with restore, rate limits and project API keys (phase 7). Not built: retiring
browser-only mode.

From phase 3, templates and drafts for server projects are built (`/api/team/drafts`).

Phase 5 is built (26 Dec 2026). Differences from the plan: unpublish is
`DELETE /api/team/projects/:id/publish`; "View on POC" is removed for server projects only and
stays for work kept in the browser until that mode is retired (phase 7).

Phase 6 is built (26 Dec 2026) for server projects. Differences: the client's API is read when
someone presses the button, not on a schedule, and `/plot-details` stays for the repo's own
files (a server project's saved plot details are included when it is published).

| # | Work | Done when |
|---|---|---|
| 0 | Merge PR #7. Neon, Blob and Google sign-in set up. Migration runner, env check, `GET /api/health` | A preview deploy reports the database and storage as reachable |
| 1 | Sign-in, allow-list, admin role, people screen, sign-in check on tool routes; `EDITOR_PASSWORD` removed | Signed out, the editor redirects and write routes answer 401 |
| 2 | Projects: database store, routes, `api` storage mode, project list screen, asset upload, trash | Your project opens on another computer; someone else can't see it; a stale save gets 412 |
| 3 | Drafts, templates, GIS and import/export on the server; "Send my projects to the server"; repo projects given to the admin | Every way of creating a project works signed in, with nothing saved only in the browser |
| 4 | Sharing and handover, activity list | An editor can save and publish; a viewer can't; both actions are recorded |
| 5 | Publish, versions, restore, preview links, public read; "View on POC" removed | An edit appears in the application only after Publish; a restore brings the old one back |
| 6 | Unit data: screen, spreadsheet import, client API; status and price merged into the published read | A price changed here shows in the application without opening the editor |
| 7 | Cleanup job, backups and restore drill, rate limits, retire `browser` mode | A restore has been done once on a copy |

### Testing in every phase

- Store and rule tests with `node:test`; the `ProjectStore` tests run against both `FileStore`
  and the database store (a throwaway Neon branch).
- An access test per route: signed out, stranger, viewer, editor, owner, admin.
- A browser pass of the changed screens, then `type-check`, `lint`, `test`, `check:structure`.

## Needed from you

- A Neon database, a Vercel Blob store and a Google OAuth client. You put the secrets in
  `.env.local` and Vercel; they are never committed.
- Who the first admin is, and which email addresses or domains may sign in.
- A Vercel plan: files already take 439 MB, the Hobby plan includes about 1 GB and is for
  non-commercial use, so expect Pro.
