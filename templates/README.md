# Templates

A template is a kind of project, described as data: `<id>/template.json`. The
viewer is the same for every template; a manifest says which levels a visitor
walks through, which data and shared media each level needs, which viewer
features the project may use, and which files a client must supply. No code
branches on a template id: the editor builds its panels from the manifest, the
client data request is derived from it, and `npm run contract:check` checks
each POC (its `template` in `data/pocs/pocs.json`) against it.

| Template | From | Levels |
|---|---|---|
| `masterplan-villas` | UAE (`uae`) | masterplan → district → cluster → villa plot (page); optionally apartment building → apartment |
| `floors-first` | Coral Bay | location → building (façade) → floor (plan) → residence (page) |
| `facade-video` | Lumen Ridge | city view → tower (façade clip) → floor → unit |
| `orbit-tower` | Maserati Island | island → building (drone orbit) → floor → unit (orbit slot) |

Verdes by Haven has no template: it is built as its own pages
(`app/poc/verdes-by-haven/`, `components/dubai/`).

## A manifest

The schema is `TemplateManifest` in `contract/template.ts` (JSON Schema:
`contract/template.schema.json`).

| Field | What |
|---|---|
| `id`, `version` | Kebab-case id = the folder name; semver. A project pins `template: { id, version }`. |
| `levels` | `{ type, label, scene?, shape?, optional? }`, top to bottom. `type` is the entity type (`entities[].type`); `scene` how the level is shown; `shape` how it's picked on its parent's scene (`hotspot`, `marker`, `slot`). |
| `features` | Viewer features the template offers (`FEATURE_IDS`). A project using one that isn't listed fails the check. |
| `fields` | Per level: `{ id, kind: category \| value, label, required?, min?, max?, integer?, unit? }`. `id` is the project's category / value id; units come from the project (m², sq ft, AED…). |
| `slots` | Per level: `{ id, kind, label, required? }`: the shared media it takes (`{ "use": id }` in a media list), filled by a resource of that `kind`. `label` is what the viewer shows the items under. |
| `assets` | Files a client supplies, per level, with MIME types and a plain-English spec (goes into the data request). |

What the check reports against a template: features the project uses that
the template doesn't offer; template fields the project doesn't define (or
defines as the other kind); entities whose type isn't a level, missing
required fields, values outside `min` / `max` / `integer`; required slots
nothing fills and slots filled with the wrong kind of resource; slots in media
lists the template doesn't name (warning).

## Adding or changing one

- New template: a folder with `template.json`, then point a POC's
  `template` at it and run `npm run contract:check`.
- Adding fields, slots, features or optional levels is a minor version;
  removing or renaming any of them is a major version (projects pinned to the
  old major then fail the check until migrated).
- A new viewer feature is added to `FEATURES` in `contract/template.ts` with
  how it's detected, and to the templates that offer it.
