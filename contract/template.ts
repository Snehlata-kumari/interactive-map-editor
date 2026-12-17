/**
 * Templates: what kind of project a file is, as data (templates/<id>/template.json).
 * A manifest lists the levels a visitor walks through, the data each level
 * needs (fields), the shared media it takes (slots), the viewer features it
 * may use and the files a client supplies. The editor builds its panels from
 * it, the data request is derived from it, and validateAgainstTemplate checks
 * a project against it. Nothing in the apps branches on a template id.
 */
import { z } from "zod";
import { isSlot, pickResource } from "./resolve.ts";
import type { ContractMediaEntry, ContractProject } from "./schema.ts";
import type { Issue } from "./validate.ts";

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
  "callout-labels": { label: "Callout names on outlines", uses: (p) => anyScene(p, (s) => s.labelStyle === "callout") },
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
  optional: z.boolean().optional(),
});

/** A piece of data a level needs, by its category / value id. */
export const FieldSpec = z.strictObject({
  id: z.string().min(1),
  kind: z.enum(["category", "value"]),
  label: z.string(),
  required: z.boolean().optional(),
  /** value fields: unit shown and limits checked on import. */
  unit: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  integer: z.boolean().optional(),
});

/** Shared media a level takes, filled from a resource (`{ use: id }`). */
export const SlotSpec = z.strictObject({
  id: Kebab,
  /** What resources fit it (resources[].kind). */
  kind: Kebab,
  /** The label the viewer shows its items under ("Unit plan", "Enter VR · Kitchen"). */
  label: z.string(),
  required: z.boolean().optional(),
});

/** A file the client supplies, with the spec that goes into the data request. */
export const AssetSpec = z.strictObject({
  level: Kebab,
  id: Kebab,
  label: z.string(),
  mime: z.array(z.string().regex(/^[a-z]+\/[a-z0-9.+*-]+$/)).min(1),
  required: z.boolean().optional(),
  spec: z.string(),
});

export const TemplateManifest = z.strictObject({
  id: Kebab,
  version: SemVer,
  name: z.string(),
  description: z.string(),
  /** The POC it was taken from (data/pocs/<slug>). */
  basedOn: z.string().optional(),
  levels: z.array(Level).min(1),
  features: z.array(z.enum(FEATURE_IDS)),
  fields: z.record(Kebab, z.array(FieldSpec)),
  slots: z.record(Kebab, z.array(SlotSpec)),
  assets: z.array(AssetSpec),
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
  for (const [what, byLevel] of [["fields", t.fields], ["slots", t.slots]] as const)
    for (const [level, list] of Object.entries(byLevel)) {
      if (!levels.has(level)) out.push({ severity: "error", path: `${what}.${level}`, message: `"${level}" is not one of the levels` });
      const ids = list.map((x) => x.id);
      if (new Set(ids).size !== ids.length) out.push({ severity: "error", path: `${what}.${level}`, message: "an id is listed twice" });
    }
  for (const a of t.assets) if (!levels.has(a.level)) out.push({ severity: "error", path: `assets.${a.id}`, message: `level "${a.level}" is not one of the levels` });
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

  // Slots used in media lists that the template doesn't define.
  const used = new Set<string>();
  const collect = (list: ContractMediaEntry[] | undefined) => list?.forEach((m) => isSlot(m) && used.add(m.use));
  for (const s of p.scenes) {
    collect(s.details?.tour);
    for (const x of [...(s.hotspots ?? []), ...(s.markers ?? [])]) {
      collect(x.info?.media);
      collect(x.info?.details?.tour);
    }
  }
  for (const slot of used) if (!slotIds.has(slot)) warn("(project)", `slot "${slot}" is not one of template "${t.id}"'s slots`);
  return out;
}
