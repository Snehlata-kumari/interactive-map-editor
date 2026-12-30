---
name: add-display-option
description: Add a setting that changes how the POC site shows a project (contract field plus its editor control). Use for new contract fields, look / layout / label options.
---

1. The field is added in the POC repo's `contract/` first, then `npm run contract:sync`
   here. Never edit `contract/` in this repo.
2. `lib/types.ts`: the editor's field. **Absent = unknown, the file's value stays.**
3. `lib/contract-adapter.ts`: `fromContract` reads it, `toContract` writes only what changed.
   Editor projects: also `toPreviewContract`.
4. Control in the editor, same change (scene → `scene-look-section.tsx`, project layout →
   `layout-section.tsx` + `lib/ui-layout.ts`).
5. Template-provided value → `lib/templates/manifest.ts`, then `npm run templates:schema`
   and `npm run templates:check`.
6. Test the round trip (`tests/scene-look.test.mts` is the model), then the `verify` skill.
