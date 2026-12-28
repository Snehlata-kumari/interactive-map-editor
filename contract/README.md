# Project contract

The JSON format shared by the POC site, the editor (`interactive-map-editor`)
and, later, the backend: one project file = one client project. This folder is
the master copy. It has no imports from the app, so it can be copied as-is
into the editor repo (`npm run contract:sync` there).

| File | What |
|---|---|
| `schema.ts` | The format as Zod schemas, with comments. |
| `resolve.ts` | `resolveProject(project)`: the file as the viewer reads it (slots expanded, `asset:` refs → paths). The site runs every file through it (`toProject`, `lib/project.ts`). No zod: safe in the browser. |
| `ui.ts` | The `ui` block's defaults and presets, and `resolveUi(ui)`: the layout on desktop and on phones. No zod: safe in the browser. |
| `units.ts` | `readUnits(project, source, items)`: a client API's items as the project's categories and values, plus a report of what didn't fit. No zod, no network. |
| `validate.ts` | `validateProject(json)`: a list of issues, each with a severity, a path built from ids (`scenes[mistral].hotspots[mis-4001].link`) and a message. |
| `version.ts` | `CONTRACT_VERSION`, `migrate(json)`: brings an older file up to date, in memory. |
| `json-schema.ts`, `project.schema.json` | The format as JSON Schema (draft 2020-12), for tools that don't run TypeScript. Generated, don't edit. |

Templates (what kind of project a file is, and what a new one needs) are the
editor repo's (`templates/`, `lib/templates/manifest.ts` there); a project file
only names the one it's built on (`template`).
| `examples/` | Valid example files. `coral-one-floor-4.v1.json` uses the v1 additions on real Coral Bay files and units (sample prices and statuses). |

```bash
npm run contract:check    # every project file + the examples; fails on any error or a stale project.schema.json
npm run contract:schema   # rewrite project.schema.json after changing schema.ts
npm run contract:normalize -- data/pocs/coral-bay/project.json --by type --out /tmp/coral-bay.v1.json
                          # copied media → shared resources (below); writes only with --out, never over its input
```

## Versions

A file says which version it was written for in `schemaVersion`. A file
without it is **version 0**, the format the POCs used before the contract
existed (`lib/schema.ts`).

**Version 1.0.0** is version 0 plus optional fields only, so every version-0
file is a valid version-1 file:

| Field | What |
|---|---|
| `schemaVersion` | `"1.0.0"` |
| `template` | `{ id, version }`: the template the project is built on |
| `revision` | Goes up with every save, so a save from an outdated copy can be refused |
| `entities` | Phases, buildings, floors, units… by stable id: `{ type, label, parent, categories, values, use }` |
| `resources` | Reusable media sets (a VR tour, a plan, photos) by stable id: `{ kind, label, scope, meta, items }` |
| `use` (project, entities, hotspots) | Which resource fills each slot (plan, tour…): an id, or rules such as `{ when: { type: "2br" }, resource }` |
| `{ "use": "<slot>" }` in a media list | A placeholder for that slot's resource, expanded in place (`info.media`, `details.tour`) |
| `assets` | Files by content hash: `{ path, mime, width, height, bytes }`; media point at them as `asset:<hash>` |
| `editor` | The editor's own data (reference images, lines, styles); the site ignores it |
| `hotspots[].entity` | The entity an outline shows; several outlines may show one entity |

**Version 1.1.0** adds one optional field, `ui`: which on-screen parts show, and
where. Without it a project looks exactly as before.

```json
"ui": {
  "preset": "sidebar-right",
  "components": { "filter": { "width": 360 }, "legend": { "visible": false } },
  "mobile": { "filter": { "collapsed": false } }
}
```

Order: defaults < `preset` < `components`; below 768 px `mobile` goes on top.
A hidden part's data stays in the file. Components: `filter`, `search` (inside
the filter panel), `legend`, `markerBar`, `floorPicker`, `zoomControls`,
`projectTools`, `breadcrumb` (Back always stays), `detailPanel` (`mode`: panel or
drawer). Presets: `sidebar-left`, `sidebar-right`, `map-only`. The legend still
hides on desktop while the open filter panel shows the same colours.

**Version 1.2.0** adds two optional fields for live units from a client's own API:
`dataSource.units` (how to read that API: `auth`, `list`, `paging`, `matchBy`, `fields`
with `from`, `map`, `showWhen`) and `unitRef` on hotspots and `details` (the client's
reference of that unit). The site's README has the how-to. `dataSource` never reaches
the viewer, and the validator refuses an address that isn't https or holds a secret.

**Version 1.3.0** adds `dataSource.units.link` and the Units API standard (`units-api.ts`).
`units-fetch.ts` reads a units API as `dataSource.units` says (server only: it carries the
token); the site and the editor's Connect API screen both use it.
**Version 1.4.0** adds the layout component `unitList`: the units as a list, a second tab
of the filter panel. Off unless a project turns it on.
**Version 1.5.0** adds pins and routes. A marker category has a `style` (`label`, `badge`,
`glyph`, `dot`; it wins over `compact` / `landmark`) and a `size`; any `icon` may be
`builtin:<name>` (`icons.ts`). A scene's `routes` join two of its places (`from`, `to`,
`via` points, `mode`, `distance` in km, `minutes`, `color`); picking `to` draws the route.
The project's `routes` say how (`routes.ts` has the defaults): `visible`, `showDistance`,
`showTime`, `unit` (km or mi), `color`, `width`, `dashed`, `animate`. The figures are the
project's own: nothing is worked out from the picture.
**Version 1.6.0** adds `color` (#rrggbb) on hotspots and markers: that one's own colour, which
wins over its category's. A scene's `markerFilter: true` shows the show / hide bar for a single
marker category too (unset: from two). A marker category's `pulse` makes its pins ripple, or not.
**Version 1.7.0** adds a label style for one place: `labelStyle` on a hotspot (`none`, `tag`,
`callout`; wins over the scene's) and `style` on a marker (as a marker category's; wins over it).
**Version 1.8.0** lets a villa's or unit's page (`details`) follow the project instead of copying it:
`slots` (`{ "plan": "plan", "interior": "photos", … }`) fills its image, plan, cutsheet, interior,
gallery and tour from shared media, and `auto: true` takes the name, stats and specs it leaves out
from the outline's own data. A scene's page uses the outline that opens the scene.

## Shared resources

A unit's media list names slots instead of carrying copies:

```json
"resources": {
  "plan-2br": { "kind": "plan", "label": "2-bed plan", "scope": "coral-one", "items": [{ "type": "image", "src": "asset:48b2e3b7…", "label": "Unit plan" }] },
  "tour-standard": { "kind": "tour", "label": "Standard tour", "scope": "project", "items": [ … ] }
},
"use": { "tour": "tour-standard" },
"entities": { "coral-one": { "type": "building", "label": "Coral One", "use": { "plan": [{ "when": { "type": "2br" }, "resource": "plan-2br" }] } } },
… "hotspots": [{ "id": "C1-401", "entity": "C1-401", "info": { "media": [{ "use": "plan" }, { "use": "tour" }] } }]
```

`resolveProject` replaces each placeholder with the items of the resource that
slot gets **for that hotspot**:

1. The **nearest level with an answer wins**: the hotspot's own `use` (an
   override), then its entity's, then each ancestor's, then the project's.
2. At one level, a plain id answers for everything; in a rule list, the
   matching rule with the **most `when` keys** wins. A level whose rules don't
   match passes the question up.
3. `when` is matched against the unit's data: its entity chain's categories /
   values (nearest wins), with the hotspot's own on top.
4. Two equally specific matching rules naming different resources, or a slot
   nothing answers, are errors (`contract:check`); the viewer leaves the slot
   out.
5. A resource's `scope` limits who may use it: `"project"`, or an entity and
   everything below it.

Rules only on stable data (type, bedrooms): a rule on price or status would
change a unit's media when its price or status changes.

`contract:normalize` converts a version-0 file: each media list is split into
blocks by label ("Unit plan", "Photos · 1…4", "Enter VR · …"); a block seen
more than once becomes a resource and the list keeps a placeholder. Each slot
gets a project default plus, with `--by <keys>`, rules on the one listed key
that explains the most; the rest become per-hotspot `use`. It writes only if
the result validates and resolves back to the input exactly. On the POCs
(`--by type`): Coral Bay 934 → 463 KB, Maserati Island 4,491 → 2,243 KB,
Lumen Ridge 5,633 → 4,051 KB, Verdes 315 → 291 KB, all lossless. The POC
files themselves are not converted yet: their build scripts still write
version 0.

The validator checks, beyond the shape: every link, parent, angle, colour
category, filter, palette, plan scene, amenity and tour doorway exists; ids are
not used twice in a scene; points are 0–100; and for v1, entities' parents exist
and don't loop, `use` names existing resources that belong to that entity or
one above it, `when` names real categories / values, every slot resolves to
exactly one resource, tour doorways name a label of the expanded list, and
every `asset:` exists.

## Changing the contract

- **Adding an optional field** is a minor version (1.1.0). Add it to
  `schema.ts` and to `lib/schema.ts` (the viewer's documented types = a
  resolved project: type-check fails in `lib/contract-compat.ts` until both
  agree; a field that only the stored file has, like `use`, is left out by
  `ResolvedProject`), handle it in `resolve.ts` if it must be expanded, then run
  `npm run contract:schema` and `npm run contract:check`.
- **Anything else** (renaming, removing, changing a meaning) is a major
  version: bump `CONTRACT_VERSION`, add a step to `STEPS` in `version.ts`
  that converts the old shape, and list the change here.
- Copy the folder into the editor repo in the same change, once it has one.
