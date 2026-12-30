# UI / UX audit — 2026-12-18

Rules: Vercel Web Interface Guidelines (`.claude/skills/web-design-guidelines`),
plus consistency and ease-of-use checks. Covers `components/` and `app/` pages
(API routes not reviewed). Screens checked in the browser: editor, New project,
viewer (desktop and 390 px). Dialogs, tool panels and the draft form were
reviewed from code only. Items 1–5 under "Fix first" were fixed the same day
(see `HISTORY.md`); the rest is open. Line numbers are from before those fixes.

## Fix first (done)

| # | Problem | Where |
|---|---|---|
| 1 | "Back to editor" is shown to every visitor of `/scene/<id>`, and so is the "No plots on this scene yet" editor hint. The prop's comment says dev only | `app/scene/[id]/page.tsx:32`, `components/organisms/viewer/scene-viewer.tsx:33,253,268` |
| 2 | Removing an item in the New project form deletes it, everything inside it and its file entries at once: no confirm, no undo, saved after 0.8 s. Same for shared media. Removing a file also deletes the upload | `new-project/hierarchy-editor.tsx:98,122`, `shared-media.tsx:93,123`, `project-form.tsx:101` |
| 3 | Dropdown options are not announced to screen readers while arrowing (no `aria-activedescendant`, options have no id) | `molecules/select.tsx:120,148` |
| 4 | Error messages vanish after 6 s, including the long "Not saved: changed elsewhere" one | `templates/editor/editor.tsx:147,542` |
| 5 | 60 scenes in a flat list in a short scroll box, no search; two are both called "Mistral" | `editor/project-panel.tsx:199` |

**2026-12-26:** “Easy to understand” and “Guideline findings by file” are closed (many were
already fixed; the rest today). Left as they are: developer steps on the “add a template”
page, and the editor video, which follows the system's motion setting but has no pause
button. “Consistent” is closed too: deletes that ask all use `ConfirmButton` (removing a
category, route or scene video just happens, and Undo brings it back).

## Easy to understand

- Docs name menus that don't exist: "Projects ▾" (`app/documentation/page.tsx:102,329`; it is Project tab → "Projects: new, open, delete"), "Scene settings" (`:168,310,479`, also `editor/canvas.tsx:936`), "bar under the toolbar" (`:117`; it is at the bottom), "✎ Draw area" (`:121`; the tool is "Polygon"), "Facilities from GIS files…" (`:330`; the button is "Facilities").
- One thing, four names: shape / plot / area / outline. "Add N shapes" (`scene-viewer.tsx:270`, docs `:105,135`) is "Add N plots" on screen (`editor.tsx:1122`). Also "id" / "ID" / "hotspot ID", "Label" / "Name".
- Developer wording in the interface: `npm run …` commands (`template-section.tsx:40,135,200`, `unit-data.tsx:70`, `app/editor/new/page.tsx:28`), `data/project.json` (`top-bar.tsx:132`, `editor.tsx:538,542`), a "JSON" menu that also holds Save and export (`tool-panels.tsx:332`).
- "Still to do" items in the draft form are plain text; they don't jump to the field (`project-form.tsx:182`).
- A number field in Unit data silently drops text that isn't a number (`unit-data.tsx:118`).
- Tool buttons show only a name; the longer description in `TOOLS` is never used (`floating-tools.tsx:8,32`).
- Shortcuts say "Ctrl" on Mac too (`top-bar.tsx:113,118,132`, `canvas.tsx:132`).
- Saved / Unsaved disappears below 1024 px wide (`top-bar.tsx:79`).

## Consistent

- Four ways to delete: "Sure?" second click (`project-panel.tsx:252`, `orbit-field.tsx:103`), browser dialog (`project-switcher.tsx:101,105`), armed button (`draft-actions.tsx:41`), nothing (item 2; `project-panel.tsx:279`, `scene-video-field.tsx:44` can be undone).
- Editor selection is `#5e6ad2` while the theme's selection blue is `#0872c9` (`canvas.tsx:701,708,773`).
- Buttons and icon buttons written by hand instead of the shared styles: `editor.tsx:1121`, `details-card.tsx:75,80`, `project-switcher.tsx:145,152`, `project-panel.tsx:322`, `plot-look.tsx:126`, `field-input.tsx:145`, `file-slot.tsx:98`, `shared-media.tsx:123`.
- The New project screens are outside `.apple-ui`, so type, focus ring and press feedback differ from the editor (`templates/new-project-shell.tsx:15`).

## Guideline findings by file

### components/molecules
- `select.tsx:148` options lack ids for `aria-activedescendant` (item 3)
- `orbit-video.tsx:44`, `atoms/scene-video.tsx:9` looping video has no pause; ignores reduced motion
- `atoms/switch.tsx:15` `transition-all`; list the properties

### components/organisms/editor
- `tool-panels.tsx:232` dropdown has no label
- `tool-panels.tsx:275,295` pattern input and id list have no label
- `tool-panels.tsx:331` JSON menu doesn't close on Escape or outside click
- `icon-picker.tsx:50` popover doesn't close on Escape or outside click
- `project-panel.tsx:322` remove category: very small target
- `reference-pane.tsx:157` invalid class `bg-action/50/40`
- `project-switcher.tsx:102,108` delete has no error message if the request fails to connect

### components/organisms/viewer
- `shape-layer.tsx:43` name tooltip is hover only; keyboard focus shows nothing
- `shape-layer.tsx:119` pin labels overlap on phones ("Dubai" covers "Maserati Island" at 390 px)
- `scene-viewer.tsx:284` legend checkboxes are hidden; focus shows only a faint background

### components/organisms/new-project
- `draft-actions.tsx:23` no catch: button keeps spinning if the request fails
- `draft-actions.tsx:55` delete result ignored
- `field-input.tsx:145`, `file-slot.tsx:98` small remove targets

### components/templates/editor
- `editor.tsx:84` chosen scene is not kept in the URL: reload goes back to the start scene

### app
- no favicon (`/favicon.ico` returns 404)
