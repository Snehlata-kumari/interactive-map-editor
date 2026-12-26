---
paths:
  - "components/**"
  - "app/**/*.tsx"
  - "app/globals.css"
---

# UI components

- `components/` follows **atomic design** — a layer may import only from the
  layers below it (enforced by ESLint `no-restricted-imports`):
  - `atoms/` — smallest pieces, no composition: `styles.ts` (all Tailwind class
    recipes — restyle the app there), `spinner`, `skeleton`, `badge`, `kbd`,
    `hint`, `close-button`, `switch`, `pin-icon`, `copy-button`.
  - `molecules/` — small compositions of atoms: `field`, `section`,
    `panel-tabs`, `tooltip`, `toast`, `file-picker`, `notice`, `check-row`,
    `slider`, `panel-header`, `side-panel` (resizable editor panel), `error-state`, `doc-blocks`, `label-tip` (a label
    with a hover tip; `Field` takes `help`)…
  - `organisms/` — self-contained features: `editor/` (canvas, `top-bar`,
    floating tools, project / shape panels, tool panels, dialogs, the
    "What next?" checklist `next-steps` over `lib/next-steps.ts`), `viewer/` (`interactive-map(.server|.client)`,
    `scene-viewer`, `shape-layer`, `details-card`), `common/` (`modal`, `dialog-shell`).
  - `templates/` — page-level shells that own state and layout: `editor/editor.tsx`
    (state, history, toolbar; shortcuts, exports, import dialogs and bars sit beside it) + its browser / files wrappers,
    `docs-shell`, `editor-skeleton`.
  - Pages are `app/`. New UI: reuse an existing atom / molecule first; put a new
    piece in the lowest layer that fits; import with the `@/components/<layer>/…` alias.
- Standards for new code: `docs/standards.md`. Design work: use the `editor-ui` skill.
- shadcn/ui (`components.json`, `atoms/{button,input,label,select,checkbox,switch,slider,tooltip}.tsx`):
  for controls use these, through `molecules/{select,slider,tooltip,toggle,check-row}` where one
  exists; never a native `<select>`, checkbox or range. Their colour names map to our tokens in
  `app/globals.css`; always name a border colour (`border-border`, `border-input`).
