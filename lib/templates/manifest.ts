/**
 * Templates: what kind of project a file is, as data (templates/<id>/template.json).
 * Owned by the editor: the POC site only knows the project contract (contract/,
 * synced from the POC repo) and renders the project the editor configures.
 *
 * A manifest lists the levels a visitor walks through, the data each level
 * needs (fields), the shared media it takes (slots, resources), the viewer
 * features it may use, the files a client supplies (assets, with upload
 * rules) and, from format 1.1, the project-level data, branding and settings
 * a new project is created from (each field says where its value goes in the
 * project file: `target`). The editor builds its panels and the New project
 * form from it; validateAgainstTemplate checks a project against it. Nothing
 * branches on a template id.
 */
import { z } from "zod";
import { isSlot, pickResource } from "../../contract/resolve.ts";
import type { ContractMediaEntry, ContractProject } from "../../contract/schema.ts";
import { UiComponents } from "../../contract/schema.ts";
import type { Issue } from "../../contract/validate.ts";

const Kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower-case words joined by hyphens");
const SemVer = z.string().regex(/^\d+\.\d+\.\d+$/, "use MAJOR.MINOR.PATCH, e.g. 1.0.0");

/** Viewer features, each detected from the project data (FEATURES below). */
export const FEATURE_IDS = [
  "markers",
  "marker-callouts",
  "callout-labels",
  "blink",
  "palette",
  "filters",
  "search",
  "floor-picker",
  "explore-plan",
  "angles",
  "views",
  "scene-video",
  "audio",
  "films",
  "orbit",
  "unit-page",
  "tour",
  "model",
  "payment-plans",
  "gallery",
  "nearby",
] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

type Scene = ContractProject["scenes"][number];
const anyScene = (p: ContractProject, test: (s: Scene) => boolean) => p.scenes.some(test);
const anyMedia = (p: ContractProject, type: string) =>
  p.scenes.some((s) => s.hotspots?.some((h) => h.info?.media?.some((m) => "type" in m && m.type === type)) ||
    Object.values(p.resources ?? {}).some((r) => r.items.some((m) => m.type === type)));

/** How each feature shows in a project: what the viewer turns on for it. */
export const FEATURES: Record<FeatureId, { label: string; uses: (p: ContractProject) => boolean }> = {
  markers: { label: "Map markers", uses: (p) => anyScene(p, (s) => !!s.markers?.length) },
  "marker-callouts": { label: "Destination callouts (photo cards on markers)", uses: (p) => anyScene(p, (s) => !!s.markers?.some((m) => m.callout)) },
  "callout-labels": { label: "Callout names on outlines", uses: (p) => anyScene(p, (s) => s.labelStyle === "callout" || !!s.hotspots?.some((h) => h.labelStyle === "callout")) },
  blink: { label: "Blinking outlines", uses: (p) => anyScene(p, (s) => !!s.hotspotBlink) },
  palette: { label: "Per-scene status colours", uses: (p) => anyScene(p, (s) => !!s.palette) },
  filters: { label: "Filters", uses: (p) => anyScene(p, (s) => !!(s.filters?.categories?.length || s.filters?.ranges?.length)) },
  search: { label: "Search by name or id", uses: (p) => anyScene(p, (s) => !!s.filters?.search) },
  "floor-picker": { label: "Floor picker", uses: (p) => anyScene(p, (s) => s.floor !== undefined) },
  "explore-plan": { label: "Explore Plan action", uses: (p) => anyScene(p, (s) => !!s.explore) },
  angles: { label: "Change View between angles", uses: (p) => anyScene(p, (s) => !!s.angles?.length) },
  views: { label: "Image views (day / night) on one scene", uses: (p) => anyScene(p, (s) => !!s.views?.length) },
  "scene-video": { label: "Video scenes (façade clip)", uses: (p) => anyScene(p, (s) => !!s.video) },
  audio: { label: "Ambient audio", uses: (p) => anyScene(p, (s) => !!s.audio) },
  films: { label: "Film strip (drone, night clips)", uses: (p) => anyScene(p, (s) => !!s.films?.length) },
  orbit: { label: "Drone orbit (drag to turn)", uses: (p) => anyScene(p, (s) => !!s.orbit) },
  "unit-page": {
    label: "Unit / villa page",
    uses: (p) => anyScene(p, (s) => !!s.details || !!s.hotspots?.some((h) => h.info?.details)),
  },
  tour: { label: "360° VR tour", uses: (p) => anyMedia(p, "tour") },
  model: { label: "3D model", uses: (p) => anyMedia(p, "model") },
  "payment-plans": { label: "Payment plans", uses: (p) => !!p.paymentPlans?.length },
  gallery: { label: "Project gallery", uses: (p) => !!p.gallery?.length },
  nearby: { label: "Nearby places", uses: (p) => !!p.nearby?.length },
};

/** Label styles by how a level is picked on its parent's scene ("card": a photo card on a marker). */
export const LABEL_STYLES_BY_SHAPE = { hotspot: ["none", "tag", "callout"], marker: ["label", "badge", "glyph", "dot", "card"] } as const;
const LABEL_STYLE_IDS = [...LABEL_STYLES_BY_SHAPE.hotspot, ...LABEL_STYLES_BY_SHAPE.marker] as const;
export type LabelStyleId = (typeof LABEL_STYLE_IDS)[number];

/** 1.4: optional files that add a way to look at an item's scene, and the viewer feature each turns on. */
export const VIEW_USES = { "side-view": "angles", "day-film": "films", "night-film": "films" } as const;
export const isViewUse = (use: string | undefined): use is keyof typeof VIEW_USES => !!use && use in VIEW_USES;

/** One level of the hierarchy (site, building, floor, unit…). */
export const Level = z.strictObject({
  /** The entity type (entities[].type) for this level. */
  type: Kebab,
  label: z.string(),
  /** How the level is shown: the scene kind (map, aerial, facade, facade-video,
   *  orbit, floorplan, page), or none when it's an outline on its parent's scene. */
  scene: Kebab.optional(),
  /** How it's picked on its parent's scene: an outline, a marker, or an orbit slot. */
  shape: z.enum(["hotspot", "marker", "slot"]).optional(),
  /** 1.4: the label styles the form offers for this level (none chosen: the
   *  viewer's standard). Outlines: none, tag, callout; markers: label, badge, glyph, dot, card. */
  labelStyles: z.array(z.enum(LABEL_STYLE_IDS)).min(1).optional(),
  optional: z.boolean().optional(),
  /** 1.3: the levels it goes directly under, when that isn't simply the one
   *  above (villas and apartment buildings are both inside a cluster). */
  parents: z.array(Kebab).min(1).optional(),
});

/** The kinds of field a form can ask for. `category` / `value` are a unit's
 *  data (categories.<id> / values.<id>); the rest are written where `target` says. */
export const FIELD_KINDS = ["category", "value", "text", "longtext", "url", "email", "tel", "color", "number", "select", "multi", "rows", "json", "boolean"] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

/** An option of a category / select field; a category's options become the
 *  new project's category definition (with their colours). */
export const OptionSpec = z.strictObject({ value: z.string().min(1), label: z.string(), color: z.string().optional() });

/** A piece of data a level (or the project) needs, by its category / value id. */
export const FieldSpec = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(FIELD_KINDS),
  label: z.string(),
  required: z.boolean().optional(),
  /** value fields: unit shown and limits checked on import. */
  unit: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  integer: z.boolean().optional(),
  /** 1.1: the value's place in the project file, as a dotted path
   *  ("about.tagline", "theme.brand", "paymentPlans"). Level fields default
   *  to categories.<id> / values.<id> on the entity. */
  target: z.string().regex(/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)*$/, "a dotted path, e.g. about.tagline").optional(),
  /** 1.1: the form section it shows in (else the level's / the list's own). */
  section: z.string().optional(),
  /** 1.1: category / select / multi options. */
  options: z.array(OptionSpec).optional(),
  /** 1.1: shown in an empty field / used when left empty. */
  default: z.union([z.string(), z.number(), z.boolean()]).optional(),
  /** 1.1: text fields: a regular expression the value must match. */
  pattern: z.string().optional(),
  help: z.string().optional(),
  /** 1.1: value fields: the unit / prefix the viewer shows (values.<id>). */
  prefix: z.string().optional(),
});

/** Shared media a level takes, filled from a resource (`{ use: id }`). */
export const SlotSpec = z.strictObject({
  id: Kebab,
  /** What resources fit it (resources[].kind). */
  kind: Kebab,
  /** The label the viewer shows its items under ("Unit plan", "Enter VR · Kitchen"). */
  label: z.string(),
  required: z.boolean().optional(),
  /** 1.5: the part of the unit's or villa's page it fills (needs the feature unit-page). */
  page: z.enum(["plan", "cutsheet", "interior", "gallery", "tour"]).optional(),
});

/** A file the client supplies, with the spec that goes into the data request. */
export const AssetSpec = z.strictObject({
  level: Kebab,
  id: Kebab,
  label: z.string(),
  mime: z.array(z.string().regex(/^[a-z]+\/[a-z0-9.+*-]+$/)).min(1),
  required: z.boolean().optional(),
  spec: z.string(),
  /** 1.1: largest file, for documents, audio and models only (images and videos have no limits). */
  maxBytes: z.number().int().positive().optional(),
  /** 1.1: several files (a gallery, one plan per floor). */
  multiple: z.boolean().optional(),
  /** 1.1: one file may serve several entities (a typical floor plan). */
  reusable: z.boolean().optional(),
  /** 1.1: what the file becomes: the level's scene image / video / orbit
   *  video, the project gallery, or the items of a shared resource kind. 1.4:
   *  another side of it (a scene of its own), its day or night video, its sound.
   *  1.5: landmark icons, each a pin on its scene. */
  use: z.enum(["scene-image", "scene-video", "orbit-video", "gallery", "resource", "brochure", "side-view", "day-film", "night-film", "scene-audio", "landmark-icons"]).optional(),
  /** 1.4: the name of this side on the Change View buttons (scene image / video: "Front View"; a side view: its label). */
  view: z.string().min(1).optional(),
  /** 1.1: with use "resource", the resource kind its files make. */
  kind: Kebab.optional(),
});

/** 1.1: a kind of shared media (resources[].kind), with the levels it may be scoped to. */
export const ResourceKindSpec = z.strictObject({
  kind: Kebab,
  label: z.string(),
  /** "project" and / or level types. */
  scopes: z.array(Kebab).min(1),
  /** The media types its items are (image, tour, video, model…). */
  items: z.array(Kebab).min(1),
});

/** The parts of the viewer a project's `ui` block can hide or move (contract/ui.ts). */
export const UI_COMPONENT_IDS = Object.keys(UiComponents.shape) as (keyof typeof UiComponents.shape)[];

/** 1.2: a viewer component this template lets a project lay out: the choices
 *  offered and the settings a new project starts with. */
export const UiComponentSpec = z.strictObject({
  id: z.enum(UI_COMPONENT_IDS),
  label: z.string(),
  /** Allowed positions; leave out for a component that can't move. */
  positions: z.array(z.string()).min(1).optional(),
  /** Allowed modes (detailPanel). */
  modes: z.array(z.string()).min(1).optional(),
  /** Settings as in the project's ui.components.<id>. */
  default: z.record(z.string(), z.unknown()),
});

export const TemplateManifest = z.strictObject({
  id: Kebab,
  version: SemVer,
  /** The manifest format: 1.0 (absent), 1.1 (project fields, uploads, resources) 1.2 (uiComponents), 1.3 (levels' parents), 1.4 (side views, day / night videos, label styles) or 1.5 (unit pages from shared media, landmark icons). */
  format: z.enum(["1.0", "1.1", "1.2", "1.3", "1.4", "1.5"]).optional(),
  name: z.string(),
  description: z.string(),
  /** 1.1: draft templates aren't offered for new projects. */
  status: z.enum(["draft", "registered"]).optional(),
  /** 1.1: picture for the New project card (a path under public/). */
  cover: z.string().optional(),
  /** The POC it was taken from. */
  basedOn: z.string().optional(),
  /** 1.1: a project made on it (a path in this repo), checked against it by npm run templates:check. */
  example: z.string().optional(),
  levels: z.array(Level).min(1),
  features: z.array(z.enum(FEATURE_IDS)),
  fields: z.record(Kebab, z.array(FieldSpec)),
  slots: z.record(Kebab, z.array(SlotSpec)),
  assets: z.array(AssetSpec),
  /** 1.1: project-level data (about, contact, payment plans…), branding and template settings. */
  project: z.array(FieldSpec).optional(),
  branding: z.array(FieldSpec).optional(),
  settings: z.array(FieldSpec).optional(),
  /** 1.1: the kinds of shared media a project on it may have. */
  resources: z.array(ResourceKindSpec).optional(),
  /** 1.2: the layout choices a project on it has. */
  uiComponents: z.array(UiComponentSpec).optional(),
  /** A starter project.json next to the manifest (milestone 8). */
  starter: z.string().optional(),
});

export type ContractTemplate = z.infer<typeof TemplateManifest>;

/** Issues in a manifest itself: shape, then levels named by fields / slots / assets exist. */
export function validateTemplate(json: unknown): Issue[] {
  const parsed = TemplateManifest.safeParse(json);
  if (!parsed.success)
    return parsed.error.issues.map((i) => ({
      severity: i.code === "unrecognized_keys" ? "warning" : "error",
      path: i.path.map(String).join(".") || "(template)",
      message: i.code === "unrecognized_keys" ? `unknown field(s) ${i.keys.join(", ")}` : i.message,
    }));
  const t = parsed.data;
  const out: Issue[] = [];
  const levels = new Set(t.levels.map((l) => l.type));
  if (levels.size !== t.levels.length) out.push({ severity: "error", path: "levels", message: "a level type is listed twice" });
  t.levels.forEach((l, i) => {
    for (const p of l.parents ?? []) if (!t.levels.slice(0, i).some((x) => x.type === p)) out.push({ severity: "error", path: `levels.${l.type}.parents`, message: `"${p}" is not a level above it` });
  });
  for (const [what, byLevel] of [["fields", t.fields], ["slots", t.slots]] as const)
    for (const [level, list] of Object.entries(byLevel)) {
      if (!levels.has(level)) out.push({ severity: "error", path: `${what}.${level}`, message: `"${level}" is not one of the levels` });
      const ids = list.map((x: { id: string }) => x.id);
      if (new Set(ids).size !== ids.length) out.push({ severity: "error", path: `${what}.${level}`, message: "an id is listed twice" });
    }
  for (const a of t.assets) if (!levels.has(a.level) && a.level !== "project") out.push({ severity: "error", path: `assets.${a.id}`, message: `level "${a.level}" is not one of the levels` });

  // 1.1: where values go, options, and resource kinds.
  for (const [level, list] of Object.entries(t.fields))
    for (const f of list)
      if (f.kind !== "category" && f.kind !== "value") out.push({ severity: "error", path: `fields.${level}.${f.id}`, message: `a ${level} field is unit data: "category" or "value", not "${f.kind}"` });
  for (const what of ["project", "branding", "settings"] as const)
    for (const f of t[what] ?? []) {
      if (!f.target) out.push({ severity: "error", path: `${what}.${f.id}`, message: "needs a target: where its value goes in the project file" });
      if ((f.kind === "select" || f.kind === "multi") && !f.options?.length) out.push({ severity: "error", path: `${what}.${f.id}`, message: `a ${f.kind} field needs options` });
    }
  const kinds = new Set((t.resources ?? []).map((r) => r.kind));
  for (const r of t.resources ?? [])
    for (const scope of r.scopes)
      if (scope !== "project" && !levels.has(scope)) out.push({ severity: "error", path: `resources.${r.kind}`, message: `scope "${scope}" is not "project" or one of the levels` });
  for (const a of t.assets)
    if (a.use === "resource" && (!a.kind || !kinds.has(a.kind))) out.push({ severity: "error", path: `assets.${a.id}`, message: `makes shared media of kind "${a.kind ?? "?"}", which isn't in resources` });
  for (const list of Object.values(t.slots))
    for (const s of list)
      if (t.resources && !kinds.has(s.kind)) out.push({ severity: "warning", path: `slots.${s.id}`, message: `takes "${s.kind}", which isn't in resources` });

  // 1.4: other views need a scene to add to, and the feature that shows them; label styles fit the shape.
  const needs = (path: string, feature: FeatureId) => {
    if (!t.features.includes(feature)) out.push({ severity: "error", path, message: `needs the feature "${feature}"` });
  };
  for (const a of t.assets) {
    if (a.use === "scene-audio") needs(`assets.${a.id}`, "audio");
    if (a.use === "landmark-icons") needs(`assets.${a.id}`, "markers");
    if (!isViewUse(a.use)) continue;
    needs(`assets.${a.id}`, VIEW_USES[a.use]);
    if (!t.assets.some((x) => x.level === a.level && (x.use === "scene-image" || x.use === "scene-video" || x.use === "orbit-video")))
      out.push({ severity: "error", path: `assets.${a.id}`, message: `level "${a.level}" has no view of its own to add this to` });
  }
  for (const [level, list] of Object.entries(t.slots)) {
    const parts = list.flatMap((s) => s.page ?? []);
    if (parts.length) needs(`slots.${level}`, "unit-page");
    if (new Set(parts).size !== parts.length) out.push({ severity: "error", path: `slots.${level}`, message: "two slots fill the same part of the page" });
  }
  for (const l of t.levels) {
    const fit: readonly string[] = l.shape === "hotspot" || l.shape === "marker" ? LABEL_STYLES_BY_SHAPE[l.shape] : [];
    for (const s of l.labelStyles ?? []) if (!fit.includes(s)) out.push({ severity: "error", path: `levels.${l.type}.labelStyles`, message: `"${s}" doesn't fit a level shown as ${l.shape ?? "no shape"}` });
    if (l.labelStyles?.includes("callout")) needs(`levels.${l.type}.labelStyles`, "callout-labels");
    if (l.labelStyles?.includes("card")) needs(`levels.${l.type}.labelStyles`, "marker-callouts");
  }

  // 1.2: each default is valid for its component, and one of the choices offered.
  const seen = new Set<string>();
  for (const c of t.uiComponents ?? []) {
    const at = `uiComponents.${c.id}`;
    const error = (message: string) => out.push({ severity: "error", path: at, message });
    if (seen.has(c.id)) error("listed twice");
    seen.add(c.id);
    const accepts = (settings: Record<string, unknown>) => UiComponents.safeParse({ [c.id]: settings }).success;
    if (!accepts(c.default)) error("default has a setting the viewer doesn't have for this component");
    for (const position of c.positions ?? []) if (!accepts({ position })) error(`the viewer can't place it at "${position}"`);
    for (const mode of c.modes ?? []) if (!accepts({ mode })) error(`the viewer has no mode "${mode}" for it`);
    for (const [key, choices] of [["position", c.positions], ["mode", c.modes]] as const)
      if (c.default[key] !== undefined && !choices?.includes(String(c.default[key]))) error(`default ${key} "${String(c.default[key])}" is not one of its ${key}s`);
  }
  return out;
}

/** Issues in a project (valid against the contract) measured against its template. */
export function validateAgainstTemplate(p: ContractProject, t: ContractTemplate): Issue[] {
  const out: Issue[] = [];
  const error = (path: string, message: string) => out.push({ severity: "error", path, message });
  const warn = (path: string, message: string) => out.push({ severity: "warning", path, message });

  if (p.template && p.template.id !== t.id) error("template.id", `"${p.template.id}", checked against "${t.id}"`);
  if (p.template && p.template.version.split(".")[0] !== t.version.split(".")[0])
    error("template.version", `${p.template.version} is a different major version from the template's ${t.version}`);

  // Features the viewer would turn on that the template doesn't offer.
  for (const id of FEATURE_IDS)
    if (!t.features.includes(id) && FEATURES[id].uses(p)) error("(project)", `uses "${FEATURES[id].label}" (${id}), which template "${t.id}" doesn't offer`);

  // Every field the template names is defined in the project, as the right kind.
  for (const [level, fields] of Object.entries(t.fields))
    for (const f of fields) {
      const defined = f.kind === "category" ? p.categories?.[f.id] : p.values?.[f.id];
      const other = f.kind === "category" ? p.values?.[f.id] : p.categories?.[f.id];
      if (other) error(f.kind === "category" ? `values.${f.id}` : `categories.${f.id}`, `${level} field "${f.id}" should be a ${f.kind}`);
      else if (!defined && f.required) error(f.kind === "category" ? "categories" : "values", `${level} field "${f.id}" (${f.label}) is required by template "${t.id}"`);
    }

  // Entities: a level of the template, with their required data and slots.
  const levelOf = new Map(t.levels.map((l) => [l.type, l]));
  const slotIds = new Set(Object.values(t.slots).flat().map((s) => s.id));
  for (const [id, e] of Object.entries(p.entities ?? {})) {
    const at = `entities.${id}`;
    if (!levelOf.has(e.type)) {
      error(`${at}.type`, `"${e.type}" is not a level of template "${t.id}" (${[...levelOf.keys()].join(", ")})`);
      continue;
    }
    const linked = p.scenes.flatMap((s) => (s.hotspots ?? []).filter((h) => h.entity === id));
    for (const f of t.fields[e.type] ?? []) {
      const value = f.kind === "category"
        ? (e.categories?.[f.id] ?? linked.find((h) => h.categories?.[f.id] !== undefined)?.categories?.[f.id])
        : (e.values?.[f.id] ?? linked.find((h) => h.values?.[f.id] !== undefined)?.values?.[f.id]);
      if (value === undefined) {
        if (f.required) error(at, `${f.label} ("${f.id}") is required for a ${levelOf.get(e.type)?.label.toLowerCase()}`);
        continue;
      }
      if (typeof value !== "number") continue;
      if (f.min !== undefined && value < f.min) error(`${at}.values.${f.id}`, `${value} is below the minimum ${f.min}`);
      if (f.max !== undefined && value > f.max) error(`${at}.values.${f.id}`, `${value} is above the maximum ${f.max}`);
      if (f.integer && !Number.isInteger(value)) error(`${at}.values.${f.id}`, `${value} should be a whole number`);
    }
    for (const s of t.slots[e.type] ?? []) {
      const pick = pickResource(p, { entity: id }, s.id);
      const r = pick.resource ? p.resources?.[pick.resource] : undefined;
      if (r && r.kind !== s.kind) error(at, `slot "${s.id}" gets "${pick.resource}", a ${r.kind}; it takes a ${s.kind}`);
      else if (!r && s.required && !pick.conflict) error(at, `slot "${s.id}" (${s.label}) is required and nothing assigns it`);
    }
  }

  // Layout: only components the template offers, at the positions it allows (a 1.2 template).
  if (t.uiComponents) {
    const specs = new Map<string, z.infer<typeof UiComponentSpec>>(t.uiComponents.map((c) => [c.id, c]));
    for (const part of ["components", "mobile"] as const)
      for (const [id, settings] of Object.entries(p.ui?.[part] ?? {})) {
        const spec = specs.get(id);
        if (!spec) {
          error(`ui.${part}.${id}`, `not a component of template "${t.id}"`);
          continue;
        }
        const { position, mode } = settings as { position?: string; mode?: string };
        if (position && !spec.positions?.includes(position)) error(`ui.${part}.${id}.position`, `"${position}" is not offered by template "${t.id}"`);
        if (mode && !spec.modes?.includes(mode)) error(`ui.${part}.${id}.mode`, `"${mode}" is not offered by template "${t.id}"`);
      }
  }

  // Slots used in media lists that the template doesn't define.
  const used = new Set<string>();
  const collect = (list: ContractMediaEntry[] | undefined) => list?.forEach((m) => isSlot(m) && used.add(m.use));
  for (const s of p.scenes) {
    collect(s.details?.tour);
    for (const slot of Object.values(s.details?.slots ?? {})) used.add(slot);
    for (const x of [...(s.hotspots ?? []), ...(s.markers ?? [])]) {
      collect(x.info?.media);
      collect(x.info?.details?.tour);
      for (const slot of Object.values(x.info?.details?.slots ?? {})) used.add(slot);
    }
  }
  for (const slot of used) if (!slotIds.has(slot)) warn("(project)", `slot "${slot}" is not one of template "${t.id}"'s slots`);
  return out;
}
