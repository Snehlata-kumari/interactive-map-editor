/**
 * What the template panels show and edit, worked out from the project's
 * template (templates/<id>/template.json, synced from the POC repo) — no
 * template is named in code. Only for projects in the POC site's format
 * (`project.contract`, lib/contract-adapter.ts).
 *
 * - `levelOf`: which level of the template an outline is (a residence, a floor…).
 * - `fieldValue` / `fieldPatch`: a level's data on an outline, read and set.
 * - `slotChoice`: which shared media a slot gets, and where that choice comes from.
 * - `checkProject`: the contract and template checks on what the editor holds.
 * - `gaps`: required data missing, counted per level.
 */
import { toContract } from "./contract-adapter";
import { validateProject, type Issue } from "@/contract/validate.ts";
import { validateAgainstTemplate, type ContractTemplate } from "@/contract/template.ts";
import { lineage, pickResource, type Owner } from "@/contract/resolve.ts";
import type { ContractProject } from "@/contract/schema.ts";
import type { Project, Scene, Shape, ShapeData } from "./types";

type Field = ContractTemplate["fields"][string][number];
type Slot = ContractTemplate["slots"][string][number];
type Level = ContractTemplate["levels"][number];

/** Is this project in the POC site's format (so the template panels apply)? */
export const isContractBacked = (p: Project) => !!p.contract;

/** The template the project is built on, if it names one we have. */
export const templateOf = (p: Project, templates: ContractTemplate[]) =>
  templates.find((t) => t.id === p.contract?.template?.id);

/** The scene's colour category: the contract category the shapes' `category` ids are options of. */
export function colorByOf(p: Project, scene: Scene): string | undefined {
  for (const s of scene.shapes) {
    const at = s.category?.indexOf(":") ?? -1;
    const id = at > 0 ? s.category!.slice(0, at) : undefined;
    if (id && p.contract?.categories?.[id]) return id;
  }
  return undefined;
}

/** The outline's own categories, with the colour category (kept as its `category`). */
function categoriesOf(p: Project, scene: Scene, shape: Shape): Record<string, string> {
  const out = { ...shape.data?.categories };
  const colorBy = colorByOf(p, scene);
  if (colorBy && shape.category?.startsWith(`${colorBy}:`)) out[colorBy] = shape.category.slice(colorBy.length + 1);
  return out;
}

/** The levels outlines can be (shown as outlines or orbit slots on a scene). */
export const outlineLevels = (t: ContractTemplate): Level[] => t.levels.filter((l) => l.shape === "hotspot" || l.shape === "slot");

/**
 * The level an outline is: its entity's type when it has one; else the level
 * whose fields it has the most data for; else unknown (see `guessLevel`).
 */
export function levelOf(p: Project, scene: Scene, shape: Shape, t: ContractTemplate): string | undefined {
  const entity = shape.data?.entity ? p.contract?.entities?.[shape.data.entity] : undefined;
  if (entity && t.levels.some((l) => l.type === entity.type)) return entity.type;
  const levels = outlineLevels(t);
  const categories = categoriesOf(p, scene, shape);
  let best: { type: string; score: number } | undefined;
  for (const l of levels) {
    const score = (t.fields[l.type] ?? []).filter((f) => (f.kind === "category" ? categories[f.id] : shape.data?.values?.[f.id]) !== undefined).length;
    if (score > 0 && (!best || score >= best.score)) best = { type: l.type, score };
  }
  return best?.type;
}

/** A starting level for an outline with no data yet: one that opens another
 *  scene (a floor band) is the level above the deepest, others the deepest. */
export function guessLevel(shape: Shape, t: ContractTemplate): string | undefined {
  const levels = outlineLevels(t);
  return (shape.link && levels.length > 1 ? levels.at(-2) : levels.at(-1))?.type;
}

export interface FieldValue {
  /** The outline's own value ("" = none). */
  own: string | number | undefined;
  /** The value it gets from its entity or an ancestor, when it has none of its own. */
  inherited?: { value: string | number; from: string };
}

export function fieldValue(p: Project, scene: Scene, shape: Shape, f: Field): FieldValue {
  const own = f.kind === "category" ? categoriesOf(p, scene, shape)[f.id] : shape.data?.values?.[f.id];
  if (own !== undefined) return { own };
  for (const e of lineage(p.contract?.entities ?? {}, shape.data?.entity)) {
    const value = f.kind === "category" ? e.categories?.[f.id] : e.values?.[f.id];
    if (value !== undefined) return { own, inherited: { value, from: e.label } };
  }
  return { own };
}

/** The shape patch that sets field `f` to `value` (undefined = remove). */
export function fieldPatch(p: Project, scene: Scene, shape: Shape, f: Field, value: string | number | undefined): Partial<Shape> {
  if (f.kind === "category" && f.id === colorByOf(p, scene))
    return { category: value === undefined || value === "" ? undefined : `${f.id}:${value}` };
  const key = f.kind === "category" ? "categories" : "values";
  const next: Record<string, string | number> = { ...shape.data?.[key] };
  if (value === undefined || value === "") delete next[f.id];
  else next[f.id] = value;
  const data: ShapeData = { ...shape.data, [key]: Object.keys(next).length ? next : undefined };
  return { data: Object.values(data).some((v) => v !== undefined) ? data : undefined };
}

/** Problems with a value against its field (limits, whole numbers). */
export function fieldProblem(f: Field, value: string | number | undefined): string | undefined {
  if (value === undefined || value === "") return f.required ? "Required" : undefined;
  if (typeof value !== "number") return undefined;
  if (f.min !== undefined && value < f.min) return `At least ${f.min}`;
  if (f.max !== undefined && value > f.max) return `At most ${f.max}`;
  if (f.integer && !Number.isInteger(value)) return "A whole number";
  return undefined;
}

/** The parts of the project pickResource reads. */
const resolvable = (p: Project): ContractProject => ({ name: "", rootScene: "", scenes: [], entities: p.contract?.entities, resources: p.contract?.resources, use: p.contract?.use });

export interface SlotChoice {
  /** The resource it gets (id), if any. */
  resource?: string;
  /** Several rules tie: the resources they name. */
  conflict?: string[];
  /** Where the choice is made: "here", an entity's label, "project" or none. */
  from?: string;
}

export function slotChoice(p: Project, scene: Scene, shape: Shape, slot: Slot): SlotChoice {
  const owner: Owner = { use: shape.data?.use, entity: shape.data?.entity, categories: categoriesOf(p, scene, shape), values: shape.data?.values };
  const picked = pickResource(resolvable(p), owner, slot.id);
  const from = shape.data?.use?.[slot.id] !== undefined
    ? "here"
    : (lineage(p.contract?.entities ?? {}, shape.data?.entity).find((e) => e.use?.[slot.id] !== undefined)?.label ?? (p.contract?.use?.[slot.id] !== undefined ? "project" : undefined));
  return { ...picked, from };
}

/** The shape patch that makes slot `slot` use `resource` here (undefined = inherit). */
export function slotPatch(shape: Shape, slot: string, resource: string | undefined): Partial<Shape> {
  const use = { ...shape.data?.use };
  if (resource) use[slot] = resource;
  else delete use[slot];
  const data: ShapeData = { ...shape.data, use: Object.keys(use).length ? use : undefined };
  return { data: Object.values(data).some((v) => v !== undefined) ? data : undefined };
}

/** The contract and template checks on the file as Save would write it: the
 *  stored file (`base`) with the editor's edits. Without it, on what the
 *  editor holds alone (references to what only the file has may then show
 *  as missing). */
export function checkProject(p: Project, t: ContractTemplate | undefined, base?: ContractProject): Issue[] {
  const contract = toContract(p, base);
  const issues = validateProject(contract);
  // The template checks read the data as it is; only a file for another contract version stops them.
  return t && !issues.some((i) => i.path === "schemaVersion") ? [...issues, ...validateAgainstTemplate(contract, t)] : issues;
}

export interface Gap {
  level: string;
  field: Field;
  /** Outlines missing it, as scene id + shape id. */
  missing: { scene: string; shape: string }[];
  of: number;
}

/** Required fields missing on outlines, per level and field (outlines with no level data at all are left out). */
export function gaps(p: Project, t: ContractTemplate): Gap[] {
  const out = new Map<string, Gap>();
  const counted = new Map<string, number>();
  for (const scene of p.scenes)
    for (const shape of scene.shapes) {
      if (shape.kind !== "polygon" || !shape.data) continue;
      const level = levelOf(p, scene, shape, t);
      if (!level) continue;
      counted.set(level, (counted.get(level) ?? 0) + 1);
      for (const f of t.fields[level] ?? []) {
        if (!f.required) continue;
        const v = fieldValue(p, scene, shape, f);
        if (v.own !== undefined || v.inherited) continue;
        const key = `${level}/${f.id}`;
        if (!out.has(key)) out.set(key, { level, field: f, missing: [], of: 0 });
        out.get(key)!.missing.push({ scene: scene.id, shape: shape.id });
      }
    }
  return [...out.values()].map((g) => ({ ...g, of: counted.get(g.level) ?? 0 }));
}

/** Where an issue path points: `scenes[<scene>].hotspots[<shape>]…` → the outline. */
export function issueTarget(path: string): { scene: string; shape?: string } | undefined {
  const m = /^scenes\[([^\]]+)\](?:\.(?:hotspots|markers)\[([^\]]+)\])?/.exec(path);
  return m ? { scene: m[1], shape: m[2] } : undefined;
}
