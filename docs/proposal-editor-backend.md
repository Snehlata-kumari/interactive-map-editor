# Proposal: backend and editor redesign

2026-12-26. The layout part of the redesign and a team password are built; the backend is not. Assumption: "the application" is the POC site
(or a production app like it) that shows projects made in this editor.

## Recommendation in short

1. **Replace the team password with real sign-in** (see Security).
2. Add a backend **inside this Next app**: Postgres (Neon) + the Vercel Blob you already use + sign-in.
3. Store each project as **one JSON document with versions**, not as tables of shapes.
4. **Save** = draft, **Publish** = what the application shows.
5. Redesign the **layout**, not the colours. Keep Tailwind, the tokens and lucide; no UI library.

## Where things stand

- Checks pass: type-check, lint, 214 tests.
- Projects live in three places: files (`npm run dev`), the browser's IndexedDB (deployed),
  and Blob copies made by "View on POC". None is shared between people or devices.
- `lib/store/project-store.ts` is already the right seam: `list / get / save(base version) /
  create / copy / remove`, and it names a backend as a future implementation.
- The project contract (`contract/`) is already the format the POC site reads.

## Security

The routes that store files or start processing on a deployed site now ask for a team
password (`EDITOR_PASSWORD`, `proxy.ts`). Real sign-in, per person, comes with phase 1.

## Backend

### Choice

| Option | For | Against |
|---|---|---|
| **Next route handlers + Neon + Blob + Auth.js** (recommended) | One repo and deploy, reuses `contract/`, adapters and Blob code | Sign-in and roles are yours to wire |
| Supabase | Database, storage and auth in one | Second storage system beside Blob; free projects pause after a week idle |
| Separate service (NestJS or similar) | Useful with many other clients | A second deploy and a copy of the contract code, for no gain now |

Check current quotas and prices before committing: `public/` alone is 439 MB today.

### Data

| Table | Holds |
|---|---|
| `users`, `project_members` | who, and role: owner / editor / viewer |
| `projects` | slug, title, `format` (editor / contract), `draft` (jsonb), `draft_version`, `published_version_id` |
| `project_versions` | every published document, who and when; rollback = point at an older one |
| `assets` | project, content hash, Blob URL, type, size, dimensions |
| `unit_data` | project, hotspot ID, price / status / area |

Why a document: the editor loads and saves a whole project, undo works on the whole project,
and the contract is a document. Splitting shapes into rows adds mapping code and no feature.
`unit_data` is separate because it changes without anyone opening the editor.

Keep the stored format as `FileStore` does (either format, converted on read):
`toPreviewContract` is one-way, so converting everything to contract format would lose editor data.

### API

| Route | Use |
|---|---|
| `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id` | editor; `If-Match` / 412 as now |
| `POST /api/projects/:id/publish`, `GET …/versions` | publish, history |
| `POST /api/assets/upload` | token for a direct browser → Blob upload |
| `PATCH /api/projects/:id/units/:hotspotId` | live unit data |
| `GET /api/public/:slug` | **the application reads this**: published contract JSON with ETag, units merged |

Validate every body with zod (`contract/schema.ts` covers documents). `project.json` is 1.7 MB
and Vercel limits a request to 4.5 MB, so compress Save as "View on POC" already does.

### How an edit reaches the application

Editor → Save (draft) → Publish → new version → editor calls the application's revalidate
webhook → the application fetches `/api/public/:slug`. For preview, the application can read
the draft with a signed link, which replaces the `live-<key>` publish path.

### In this code

- New `lib/store/db-store.ts` (implements `ProjectStore`) and `api-store.ts` (browser side).
- `EditorStorage` gains `"api"`. Keep `files` for local work; retire `browser` after an import button has moved people's projects over.
- Import script: `data/projects/*` and `public/` → database and Blob.

## Editor redesign

**Built:** scene tree and layers, one inspector, scene path, status bar, resizable panels, shorter top bar, dark theme, and the first split of `editor.tsx` (still large: its state and handlers remain).

### Problems the old layout had at 1440×900

1. The left panel holds scene list, scene settings and look settings in one scroll: **5 of 60 scenes** are visible.
2. Shapes and Inspector share the right panel as tabs, so you can't see the list and the selected item together.
3. Scene settings sit on the left, shape settings on the right.
4. The top bar has about ten controls of similar weight.
5. A hint pill and the toolbar are stacked over the picture.

### Proposed layout

```
┌──────────────────────────────────────────────────────────────────────┐
│ ▣  Project ▾            UAE › Maserati Island      ● Saved  Preview  Publish │
├───────────────┬──────────────────────────────────┬───────────────────┤
│ SCENES (tree) │                                  │ nothing selected: │
│  🔍           │                                  │  Scene · Look ·   │
│  ▸ UAE        │             canvas               │  Filters          │
│    ▸ Mistral  │                                  │ area selected:    │
│───────────────│                                  │  Shape · Unit ·   │
│ LAYERS        │          [ tool bar ]            │  Style            │
│  ◇ A-012      │                                  │                   │
├───────────────┴──────────────────────────────────┴───────────────────┤
│ Select: click · ⇧ add · drag move                     Labels  − 100% + │
└──────────────────────────────────────────────────────────────────────┘
```

- **Scene tree** built from the existing links, so 60 scenes are navigable and the two "Mistral" are told apart.
- **One inspector** on the right that follows the selection.
- **Status bar** for hints, labels toggle and zoom.
- Resizable, remembered panel widths; dark theme later (needs the 70 hard-coded colours moved to tokens).
- Finish the open items in `docs/ui-audit.md` (wording, one way to delete, keyboard focus).

## Phases

| # | Work | Done when |
|---|---|---|
| 1 | Per-person sign-in | Signed-out requests are refused |
| 2 | Database store, asset upload, data import | A project is edited from two machines; a stale save gets 412 |
| 3 | Publish, versions, public read API, application switched over | An edit shows in the application after Publish |
| 4 | Split `editor.tsx` (1,637 lines) into state hooks and panels, then the new layout; standards gaps | Same features, new layout, checks green |
| 5 | Unit data API, roles, rollback screen, dark theme | — |

Phases 1–3 (backend) and 4 (design) touch different code and can swap order.

About standards phase: moving to `src/` + `features/` and renaming components to PascalCase
would change nearly every import for no user-visible gain. Suggested: keep the current layout,
apply the rules to new code (`docs/standards.md`).

## Decisions needed

1. Is "the application" the POC site, or another app?
2. Who signs in: only your team, or clients too (then organisations are needed now)?
3. Is Vercel + Neon acceptable, or is there a company platform?
4. Backend first or redesign first? (Suggested: phase 1, then backend.)
