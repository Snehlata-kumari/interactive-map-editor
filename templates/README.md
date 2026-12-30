# Templates

A template is a kind of project, described as data: `<id>/template.json`. The
viewer is the same for every template; a manifest says which levels a visitor
walks through, which data and shared media each level needs, which viewer
features the project may use, which files a client must supply (with upload
rules), and the project-level data and branding a new project is created
from. No code branches on a template id: the editor builds its panels and its
New project form from the manifest, and `npm run templates:check` checks each
manifest and its example project (`example`) against it.

Templates are the editor's own (they moved here from the POC repo). The POC
site doesn't know them: it renders one project, in the project contract's
format (`contract/`, synced from the POC repo), as configured here.

| Template | From | Levels |
|---|---|---|
| `masterplan-villas` | UAE (`uae`) | masterplan → district → cluster → villa plot (page); optionally apartment building → apartment |
| `floors-first` | Coral Bay | location → building (façade) → floor (plan) → residence (page) |
| `facade-video` | Lumen Ridge | city view → tower (façade clip) → floor → unit |
| `orbit-tower` | Maserati Island | island → building (drone orbit) → floor → unit (orbit slot) |
| `skyline-towers` | Verdes by Haven | location → skyline photo → tower (several photos) → floor → apartment |

## A manifest

The schema is `TemplateManifest` in `lib/templates/manifest.ts`. Format 1.1
(`"format": "1.1"`) adds the fields marked 1.1; a 1.0 manifest stays valid.

| Field | What |
|---|---|
| `id`, `version` | Kebab-case id = the folder name; semver. A project pins `template: { id, version }`. |
| `levels` | `{ type, label, scene?, shape?, optional? }`, top to bottom. `type` is the entity type (`entities[].type`); `scene` how the level is shown; `shape` how it's picked on its parent's scene (`hotspot`, `marker`, `slot`). 1.4: `labelStyles`, the label styles the form offers (outlines: `none`, `tag`, `callout`; markers: `label`, `badge`, `glyph`, `dot`, `card`). |
| `features` | Viewer features the template offers (`FEATURE_IDS`). A project using one that isn't listed fails the check. |
| `fields` | Per level: `{ id, kind: category \| value, label, required?, min?, max?, integer?, unit? }`. `id` is the project's category / value id; units come from the project (m², sq ft, AED…). |
| `slots` | Per level: `{ id, kind, label, required? }`: the shared media it takes (`{ "use": id }` in a media list), filled by a resource of that `kind`. `label` is what the viewer shows the items under. 1.5: `page`, the part of the villa's or unit's page it fills (`plan`, `cutsheet`, `interior`, `gallery`, `tour`; needs the feature `unit-page`). |
| `assets` | Files a client supplies, per level (or `project`), with MIME types and a plain-English spec (goes into the data request). Images and videos have no size, pixel or shape limits (write what looks best in `spec`), and any common image / video format is taken. 1.1: `maxBytes` (documents, audio, models only), `multiple`, `reusable`, `use` (what the file becomes: `scene-image`, `scene-video`, `orbit-video`, `gallery`, `brochure`, `resource` + its `kind`). 1.4: optional views of an item's scene, `side-view` (another side, a scene of its own; `view` names its button), `day-film`, `night-film`, and `scene-audio` (its sound); they need the features `angles` / `films` / `audio`. 1.5: `landmark-icons`, a pin each on the item's scene, named after its file. |
| `fields` kinds (1.1) | Level fields are unit data (`category`, `value`); a category's `options` (with colours) become a new project's definition, a value's `unit` / `prefix` too. |
| `project`, `branding`, `settings` (1.1) | Fields for the project as a whole, each with a `target`: where its value goes in the project file (`about.tagline`, `contact.email`, `theme.brand`, `paymentPlans`). Kinds: `text`, `longtext`, `url`, `email`, `tel`, `color`, `number`, `select`, `multi`, `rows` (label · value), `json`, `boolean`; `section`, `default`, `pattern`, `help`, `options`. |
| `resources` (1.1) | The kinds of shared media a project may have: `{ kind, label, scopes, items }`. `scopes` = `project` and / or level types a resource may belong to (its units inherit it). |
| `status`, `cover`, `example` (1.1) | `draft` templates aren't offered for new projects; `cover` is the New project card's picture; `example` a project made on it, checked by `npm run templates:check`. |

Format 1.2 adds `uiComponents`: the viewer parts a project on the template can
hide or move (`{ id, label, positions?, modes?, default }`), for the project's `ui`
block (`contract/README.md`). A 1.2 template also has a generated `schema.json` (the
project contract with `ui` narrowed to those choices: `npm run templates:schema`
after changing the template or the contract) and `sample/project.json`, a
complete project on it. `floors-first` (sample: Coral Bay, using the files in
`public/projects/coral-bay/`) and `skyline-towers` have `uiComponents`.

Format 1.4 adds the optional views and label styles above. The form shows them as tick
boxes and menus; what the client leaves empty is not written to the project, so the
site shows no button for it.

Format 1.5 makes the villa's / unit's page from slots with a `page`: an item with its own
picture gets the page on its scene (**View details**), one without gets it behind its card, as
long as some shared picture reaches it. The page follows the project (contract 1.8 `auto`,
`slots`), so data or shared media changed later in the editor show on it too.

What the check reports against a template: features the project uses that
the template doesn't offer; template fields the project doesn't define (or
defines as the other kind); entities whose type isn't a level, missing
required fields, values outside `min` / `max` / `integer`; required slots
nothing fills and slots filled with the wrong kind of resource; slots in media
lists the template doesn't name (warning).

## Adding or changing one

- New template: a folder with `template.json` (status `draft` until it
  passes), with an `example` project, then `npm run templates:check`.
- Adding fields, slots, features or optional levels is a minor version;
  removing or renaming any of them is a major version (projects pinned to the
  old major then fail the check until migrated).
- A new viewer feature is added to `FEATURES` in `lib/templates/manifest.ts`
  with how it's detected, and to the templates that offer it.
- The first four templates were filled to 1.1 from their POCs' own data
  (options and colours, units, brand colour, cover); their `example` is the
  imported POC (`data/projects/poc-<slug>/project.json`).
