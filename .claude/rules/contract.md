---
paths:
  - "contract/**"
  - "client-kit/**"
  - "lib/{contract-adapter,units-setup,ui-layout,scene-look,scene-sides,scene-films,amenities,routes,landmark-sheet,client-kit,unit-sheet}.ts"
  - "components/organisms/editor/**"
---

# Project contract and POC display settings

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
- Groups of pins (amenities, landmarks) are categories with an id `marker:<key>` = the
  contract's `markerCategories` (`lib/amenities.ts`). Routes are `line` shapes with a `route`
  = `scene.routes`; `useHistory(…, attachAll)` keeps their ends on their places after every
  edit (`lib/routes.ts`). Landmark / colour sheets: `lib/landmark-sheet.ts`.
