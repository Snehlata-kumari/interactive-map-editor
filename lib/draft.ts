/**
 * A new project being filled in from a template, before it exists: the
 * values of the template's project / branding / settings fields, the
 * hierarchy (entities by level, each with a stable id and its level's data)
 * the files uploaded for it, and the shared media (resources: a plan, photo
 * set or tour made once and given to many units, in the contract's own
 * `resources` / `use` shape, resolved by its `pickResource`). Saved as data/drafts/<id>.json
 * (lib/store/draft-store.ts) so it can be left and resumed; step 3 turns a
 * complete draft into a project. Pure: used by the form, the routes and tests.
 */
import type { Issue } from "@/contract/validate.ts";
import type { ContractEntity, ContractResourceRule, ContractResourceUse } from "@/contract/schema.ts";
import { pickResource } from "@/contract/resolve.ts";
import { isViewUse, type ContractTemplate, type LabelStyleId } from "./templates/manifest.ts";

type Field = ContractTemplate["fields"][string][number];
type Asset = ContractTemplate["assets"][number];

/** A field's value as the form holds it. */
export type FieldInput = string | number | boolean | string[] | { label: string; value: string }[];

export interface DraftEntity {
  /** Stable: made from the first name, never changed by a rename. */
  id: string;
  /** A level of the template. */
  type: string;
  label: string;
  /** The client's own ID for it ("Unit ID" in their sheet, API and file names): becomes `unitRef`. */
  ref?: string;
  /** An entity of a level above (none at the top). */
  parent?: string;
  categories?: Record<string, string>;
  values?: Record<string, number>;
  /** Shared media for this entity and everything in it, by slot (as the contract's `use`). */
  use?: ContractResourceUse;
}

/** Shared media made once (a 2-bedroom plan), given to units by `use`. */
export interface DraftResource {
  /** Stable, like an entity's. */
  id: string;
  /** A kind the template declares in `resources`. */
  kind: string;
  label: string;
  /** "project", or the entity whose units may use it. */
  scope: string;
}

export interface DraftFile {
  id: string;
  /** The template's asset it is for: "<level>/<asset id>". */
  asset: string;
  /** The entity it belongs to (none for project files and shared media). */
  entity?: string;
  /** The shared media it is an item of. */
  resource?: string;
  /** Where it is served from (public/drafts/<draft>/…). */
  src: string;
  name: string;
  mime: string;
  bytes: number;
  width?: number;
  height?: number;
  /** A video's first frame, as a picture: what its scene is traced on, or its card. */
  still?: { src: string; width: number; height: number };
  /** A turning video: the steps it turns in. */
  frames?: number;
}

export interface Draft {
  id: string;
  template: { id: string; version: string };
  created: string;
  updated: string;
  /** Project, branding and settings fields, by field id. */
  values: Record<string, FieldInput>;
  entities: DraftEntity[];
  files: DraftFile[];
  resources?: DraftResource[];
  /** Project-wide assignments by slot: rules on the units' data ("type = 2br → this plan"). */
  use?: ContractResourceUse;
  /** The item whose view the map opens on, when several at the top have one (else the first). */
  start?: string;
  /** The label style chosen for a level (template levels[].labelStyles); none: the viewer's standard. */
  labels?: Record<string, LabelStyleId>;
  /** Set when the project was made from it (data/projects/<slug>/). */
  made?: { slug: string; at: string };
}

/** What a file becomes that makes its item a scene (its view). */
export const SCENE_USES = new Set(["scene-image", "scene-video", "orbit-video"]);

/** The items that get a scene: those with a file for their view. */
export function viewItems(t: ContractTemplate, d: Draft): DraftEntity[] {
  const keys = new Set(t.assets.filter((a) => a.use && SCENE_USES.has(a.use)).map((a) => assetKey(a)));
  const has = new Set(d.files.filter((f) => f.entity && keys.has(f.asset)).map((f) => f.entity));
  return d.entities.filter((e) => has.has(e.id));
}

/** Items with a view and none above them: the candidates for the starting view. */
export function topViews(t: ContractTemplate, d: Draft): DraftEntity[] {
  const views = new Set(viewItems(t, d).map((e) => e.id));
  const byId = new Map(d.entities.map((e) => [e.id, e]));
  return d.entities.filter((e) => {
    if (!views.has(e.id)) return false;
    for (let at = e.parent ? byId.get(e.parent) : undefined; at; at = at.parent ? byId.get(at.parent) : undefined) if (views.has(at.id)) return false;
    return true;
  });
}

/** A template's shared-media slots: per level, `{ id, kind, label, required }`. */
export function slotsOf(t: ContractTemplate): { level: string; id: string; kind: string; label: string; required?: boolean; page?: ContractTemplate["slots"][string][number]["page"] }[] {
  return Object.entries(t.slots ?? {}).flatMap(([level, list]) => list.map((x) => ({ level, ...x })));
}

/** The resource a slot gives this entity (nearest assignment wins; see contract/resolve.ts). */
export function resourceFor(d: Draft, entityId: string, slot: string) {
  const entities: Record<string, ContractEntity> = Object.fromEntries(d.entities.map((e) => [e.id, { type: e.type, label: e.label, parent: e.parent, categories: e.categories, values: e.values, use: e.use }]));
  return pickResource({ name: "", rootScene: "", scenes: [], entities, use: d.use }, { entity: entityId }, slot);
}

/** Sets (or with `resource` undefined, clears) one entity's own choice for a slot. */
export function setEntityUse(e: DraftEntity, slot: string, resource: string | undefined): DraftEntity {
  const use = { ...e.use };
  if (resource) use[slot] = resource;
  else delete use[slot];
  return { ...e, use: Object.keys(use).length ? use : undefined };
}

/** The project's rules for a slot, as a list (a plain id = one rule for all). */
export function rulesFor(d: Draft, slot: string): ContractResourceRule[] {
  const choice = d.use?.[slot];
  return choice === undefined ? [] : typeof choice === "string" ? [{ resource: choice }] : choice;
}

export const assetKey = (a: Pick<Asset, "level" | "id">) => `${a.level}/${a.id}`;

/** Lower-case words joined by hyphens ("Tower B" → "tower-b"). */
export const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";

/** A new entity id from its name, under its parent's id ("building-a-floor-12";
 *  at the top, its level: "building-a"), made unique. */
export function entityId(type: string, label: string, taken: Iterable<string>, parentId?: string): string {
  const used = new Set(taken);
  const own = slug(label);
  const base = parentId ? `${parentId}-${own}` : own.startsWith(`${type}-`) ? own : `${type}-${own}`;
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** The project / branding / settings fields of a template, in order. */
export const projectFields = (t: ContractTemplate): Field[] => [...(t.project ?? []), ...(t.branding ?? []), ...(t.settings ?? [])];

export function emptyDraft(t: ContractTemplate, id: string, now = new Date().toISOString()): Draft {
  const values: Record<string, FieldInput> = {};
  for (const f of projectFields(t)) if (f.default !== undefined) values[f.id] = f.default;
  return { id, template: { id: t.id, version: t.version }, created: now, updated: now, values, entities: [], files: [] };
}

/** The levels an entity may be added under `parent` (none = the top): the
 *  next level, and past it while that one is optional; a level that names
 *  its `parents` goes under those only, and is passed by elsewhere. */
export function childLevels(t: ContractTemplate, parentType: string | undefined): ContractTemplate["levels"] {
  const start = parentType === undefined ? 0 : t.levels.findIndex((l) => l.type === parentType) + 1;
  if (parentType !== undefined && start === 0) return []; // not a level
  const out: ContractTemplate["levels"] = [];
  let reached = false; // the next required level: only levels naming their parents come after it
  for (let i = start; i < t.levels.length; i++) {
    const { parents, optional } = t.levels[i];
    if (parents) {
      if (parentType !== undefined && parents.includes(parentType)) out.push(t.levels[i]);
      continue;
    }
    if (!reached) out.push(t.levels[i]);
    if (!optional) reached = true;
  }
  return out;
}

const empty = (v: FieldInput | undefined) => v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/** A problem with one field's value, if any. */
export function fieldIssue(f: Field, v: FieldInput | undefined): string | undefined {
  if (empty(v)) return f.required ? "Required" : undefined;
  switch (f.kind) {
    case "value":
    case "number": {
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n)) return "A number";
      if (f.min !== undefined && n < f.min) return `At least ${f.min}`;
      if (f.max !== undefined && n > f.max) return `At most ${f.max}`;
      if (f.integer && !Number.isInteger(n)) return "A whole number";
      return undefined;
    }
    case "category":
    case "select":
      return f.options && !f.options.some((o) => o.value === v) ? "Not one of the choices" : undefined;
    case "multi":
      return Array.isArray(v) && f.options && v.some((x) => typeof x === "string" && !f.options!.some((o) => o.value === x)) ? "Not one of the choices" : undefined;
    case "url":
      return typeof v === "string" && !URL.canParse(v) ? "A full link (https://…)" : undefined;
    case "email":
      return typeof v === "string" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "An email address" : undefined;
    case "color":
      return typeof v === "string" && !/^#[0-9a-f]{6}$/i.test(v) ? "A colour like #0f4c5c" : undefined;
    case "json":
      if (typeof v !== "string") return undefined;
      try {
        JSON.parse(v);
        return undefined;
      } catch {
        return "Not valid JSON";
      }
    default:
      if (f.pattern && typeof v === "string" && !new RegExp(f.pattern).test(v)) return "Not in the expected form";
      return undefined;
  }
}

/** Formats every browser shows: a slot for one image (or video) format takes them all. */
const SHOWN = { image: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"], video: ["video/mp4", "video/webm"] };

/** The formats a slot takes. */
export const acceptedMime = (a: Pick<Asset, "mime">): string[] => [
  ...new Set([...a.mime, ...(["image", "video"] as const).flatMap((k) => (a.mime.some((m) => m.startsWith(`${k}/`)) ? SHOWN[k] : []))]),
];

/** A problem with an uploaded file against its template asset, if any. Images and
 *  videos have no size, pixel or shape limits: the asset's `spec` says what looks best. */
export function fileIssue(a: Asset, f: Pick<DraftFile, "mime" | "bytes">): string | undefined {
  const accepted = acceptedMime(a);
  if (!accepted.some((m) => m === f.mime || (m.endsWith("/*") && f.mime.startsWith(m.slice(0, -1))))) return `Not an accepted format (${accepted.join(", ")})`;
  if (a.maxBytes && !/^(image|video)\//.test(f.mime) && f.bytes > a.maxBytes) return `Larger than ${Math.round(a.maxBytes / 1048576)} MB`;
  return undefined;
}

/** Files the form asks for per entity (or for the project); shared media (resources) come in their own step. */
export const formAssets = (t: ContractTemplate) => t.assets.filter((a) => a.use !== "resource");

/**
 * Everything missing or wrong in a draft, with paths the form points at:
 * `values.<field>`, `entities.<id>[.<field>]`, `levels.<type>`,
 * `files.<asset>[.<entity>]`, `files.<file id>`.
 */
export function checkDraft(t: ContractTemplate, d: Draft): Issue[] {
  const out: Issue[] = [];
  const error = (path: string, message: string) => out.push({ severity: "error", path, message });
  if (d.template.id !== t.id) error("template", `made for "${d.template.id}", checked against "${t.id}"`);

  for (const f of projectFields(t)) {
    const problem = fieldIssue(f, d.values[f.id]);
    if (problem) error(`values.${f.id}`, `${f.label}: ${problem}`);
  }

  const byId = new Map(d.entities.map((e) => [e.id, e]));
  for (const l of t.levels)
    if (!l.optional && !d.entities.some((e) => e.type === l.type)) error(`levels.${l.type}`, `Add at least one ${lower(l.label)}`);
  for (const e of d.entities) {
    const at = `entities.${e.id}`;
    const level = t.levels.find((l) => l.type === e.type);
    if (!level) {
      error(at, `"${e.type}" is not a level of this template`);
      continue;
    }
    if (!e.label.trim()) error(at, `A ${lower(level.label)} needs a name`);
    const parent = e.parent ? byId.get(e.parent) : undefined;
    if (e.parent && !parent) error(at, `${e.label}: its parent is gone`);
    else if (!e.parent || parent) {
      // Only where the form can add it: the next level, or past optional ones.
      if (!childLevels(t, parent?.type).some((l) => l.type === e.type)) error(at, parent ? `A ${lower(level.label)} can't be directly under ${parent.label}` : `A ${lower(level.label)} needs to be inside another item`);
    }
    for (const f of t.fields[e.type] ?? []) {
      const v = f.kind === "category" ? e.categories?.[f.id] : e.values?.[f.id];
      const problem = fieldIssue(f, v);
      if (problem) error(`${at}.${f.id}`, `${e.label} · ${f.label}: ${problem}`);
    }
  }

  for (const a of formAssets(t)) {
    const files = d.files.filter((f) => f.asset === assetKey(a));
    for (const f of files) {
      const problem = fileIssue(a, f);
      if (problem) error(`files.${f.id}`, `${a.label} “${f.name}”: ${problem}`);
    }
    if (!a.required) continue;
    if (a.level === "project") {
      if (!files.length) error(`files.${assetKey(a)}`, `${a.label}: required`);
      continue;
    }
    for (const e of d.entities.filter((x) => x.type === a.level))
      if (!files.some((f) => f.entity === e.id)) error(`files.${assetKey(a)}.${e.id}`, `${e.label} · ${a.label}: required`);
  }

  // Another side or a day / night video is a view beside the item's own.
  const views = new Set(viewItems(t, d).map((e) => e.id));
  for (const a of t.assets.filter((x) => isViewUse(x.use)))
    for (const e of d.entities)
      if (e.type === a.level && !views.has(e.id) && d.files.some((f) => f.asset === assetKey(a) && f.entity === e.id))
        error(`files.${assetKey(a)}.${e.id}`, `${e.label} · ${a.label}: add its main picture or video first`);

  // Shared media: each one well placed and filled, each slot answered.
  const resources = new Map((d.resources ?? []).map((r) => [r.id, r]));
  for (const r of resources.values()) {
    const at = `resources.${r.id}`;
    const kind = t.resources?.find((k) => k.kind === r.kind);
    if (!kind) {
      error(at, `“${r.label}”: this template has no shared media of kind "${r.kind}"`);
      continue;
    }
    if (!r.label.trim()) error(at, `A ${lower(kind.label)} needs a name`);
    const scope = r.scope === "project" ? undefined : byId.get(r.scope);
    if (r.scope !== "project" && !scope) error(at, `${r.label}: what it belongs to is gone`);
    else if (!kind.scopes.includes(scope?.type ?? "project")) error(at, `${r.label}: a ${lower(kind.label)} can't belong to ${scope ? `a ${scope.type}` : "the whole project"}`);
    const asset = resourceAsset(t, r.kind);
    const files = d.files.filter((f) => f.resource === r.id);
    if (!files.length) error(at, `${r.label}: no files yet`);
    if (asset) for (const f of files) {
      const problem = fileIssue(asset, f);
      if (problem) error(`files.${f.id}`, `${r.label} “${f.name}”: ${problem}`);
    }
  }
  const inside = (e: DraftEntity, ancestor: string) => {
    for (let at: DraftEntity | undefined = e; at; at = at.parent ? byId.get(at.parent) : undefined) if (at.id === ancestor) return true;
    return false;
  };
  for (const slot of slotsOf(t)) {
    const units = d.entities.filter((e) => e.type === slot.level);
    let missing = 0;
    for (const e of units) {
      const pick = resourceFor(d, e.id, slot.id);
      const at = `use.${slot.id}.${e.id}`;
      if (pick.conflict) error(at, `${e.label} · ${slot.label}: two rules match equally (${pick.conflict.map((id) => resources.get(id)?.label ?? id).join(", ")})`);
      else if (!pick.resource) missing++;
      else {
        const r = resources.get(pick.resource);
        if (!r) error(at, `${e.label} · ${slot.label}: uses something deleted`);
        else if (r.kind !== slot.kind) error(at, `${e.label} · ${slot.label}: “${r.label}” is not a ${lower(slot.label)}`);
        else if (r.scope !== "project" && !inside(e, r.scope)) error(at, `${e.label} · ${slot.label}: “${r.label}” belongs to another part of the project`);
      }
    }
    if (slot.required && missing) error(`use.${slot.id}`, `${slot.label}: ${missing} of ${units.length} ${plural(t.levels.find((l) => l.type === slot.level)?.label ?? slot.level, units.length)} have none`);
  }
  return out;
}

/** A label in a sentence: lower case, except words in capitals ("Enter VR" → "enter VR"). */
export const lower = (label: string) => label.replace(/\b\w+\b/g, (w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase()));

/** "residence" → "residences" (labels are short English nouns). */
export const plural = (label: string, n: number) => {
  const s = lower(label);
  return n === 1 ? s : /(s|x|ch|sh)$/.test(s) ? `${s}es` : /[^aeiou]y$/.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`;
};

/** The template asset that says what files a kind of shared media takes. */
export const resourceAsset = (t: ContractTemplate, kind: string) => t.assets.find((a) => a.use === "resource" && a.kind === kind);
