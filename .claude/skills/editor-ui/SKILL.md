---
name: editor-ui
description: Design rules for this editor's interface. Use when designing, restyling or reviewing any editor or viewer UI.
---

A dense desktop tool (think Figma), not a marketing page. The canvas is the product.

## Tokens and recipes
- Colours: `@theme` in `app/globals.css`. Classes: `components/atoms/styles.ts`.
  No new hex / rgb in components; add a token first.
- One blue (`action`) for selection, focus, primary. Status colours only for status.
- Hairline borders, shadows only on floating things. 12–13px text, 28px controls.

## Layout
- Left = what exists (scenes, layers). Right = properties of the selection
  (scene settings when nothing is selected). Centre = canvas and its tools.
- One primary button per screen. Rare actions go in menus or the command palette.
- Long property lists: collapsible sections, only the common ones open.

## Every control
- Reuse an atom / molecule first. Hover, focus-visible, disabled states.
- Icon-only needs `aria-label` and a tooltip with its shortcut (⌘ on Mac).
- Loading, empty and error states. Destructive = undoable or confirmed, one way everywhere.
- Plain words for the user; "area" for a polygon; no file names or npm commands.

Full audit: the `web-design-guidelines` skill; open findings: `docs/ui-audit.md`;
planned redesign: `docs/proposal-editor-backend.md`.
