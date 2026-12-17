/**
 * A new project being filled in from a template, before it exists: the
 * values of the template's project / branding / settings fields, the
 * hierarchy (entities by level, each with a stable id and its level's data)
 * and the files uploaded for it. Saved as data/drafts/<id>.json
 * (lib/store/draft-store.ts) so it can be left and resumed; step 3 turns a
 * complete draft into a project. Pure: used by the form, the routes and tests.
 */
import type { Issue } from "@/contract/validate.ts";
import type { ContractTemplate } from "./templates/manifest";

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
  /** An entity of a level above (none at the top). */
  parent?: string;
  categories?: Record<string, string>;
  values?: Record<string, number>;
}

export interface DraftFile {
  id: string;
  /** The template's asset it is for: "<level>/<asset id>". */
  asset: string;
  /** The entity it belongs to (none for project files). */
  entity?: string;
  /** Where it is served from (public/drafts/<draft>/…). */
  src: string;
  name: string;
  mime: string;
  bytes: number;
  width?: number;
  height?: number;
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
 *  next level, and past it while that one is optional. */
export function childLevels(t: ContractTemplate, parentType: string | undefined): ContractTemplate["levels"] {
  const start = parentType === undefined ? 0 : t.levels.findIndex((l) => l.type === parentType) + 1;
  if (parentType !== undefined && start === 0) return []; // not a level
  const out: ContractTemplate["levels"] = [];
  for (let i = start; i < t.levels.length; i++) {
    out.push(t.levels[i]);
    if (!t.levels[i].optional) break;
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

/** A problem with an uploaded file against its template asset, if any. */
export function fileIssue(a: Asset, f: Pick<DraftFile, "mime" | "bytes" | "width" | "height">): string | undefined {
  const accepted = a.mime.some((m) => m === f.mime || (m.endsWith("/*") && f.mime.startsWith(m.slice(0, -1))));
  if (!accepted) return `Not an accepted format (${a.mime.join(", ")})`;
  if (a.maxBytes && f.bytes > a.maxBytes) return `Larger than ${Math.round(a.maxBytes / 1048576)} MB`;
  if (a.minWidth && f.width !== undefined && f.width < a.minWidth) return `${f.width} px wide; at least ${a.minWidth}`;
  if (a.minHeight && f.height !== undefined && f.height < a.minHeight) return `${f.height} px high; at least ${a.minHeight}`;
  if (a.aspect && f.width && f.height) {
    const [w, h] = a.aspect.split(":").map(Number);
    if (Math.abs(f.width / f.height - w / h) > 0.02 * (w / h)) return `Not ${a.aspect} (${f.width} × ${f.height})`;
  }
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
    if (!l.optional && !d.entities.some((e) => e.type === l.type)) error(`levels.${l.type}`, `Add at least one ${l.label.toLowerCase()}`);
  for (const e of d.entities) {
    const at = `entities.${e.id}`;
    const level = t.levels.find((l) => l.type === e.type);
    if (!level) {
      error(at, `"${e.type}" is not a level of this template`);
      continue;
    }
    if (!e.label.trim()) error(at, `A ${level.label.toLowerCase()} needs a name`);
    const parent = e.parent ? byId.get(e.parent) : undefined;
    if (e.parent && !parent) error(at, `${e.label}: its parent is gone`);
    else if (!e.parent || parent) {
      // Only where the form can add it: the next level, or past optional ones.
      if (!childLevels(t, parent?.type).some((l) => l.type === e.type)) error(at, parent ? `A ${level.label.toLowerCase()} can't be directly under ${parent.label}` : `A ${level.label.toLowerCase()} needs to be inside another item`);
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
  return out;
}
