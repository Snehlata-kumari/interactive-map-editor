/**
 * Groups of pins (amenities, landmarks): the contract's marker categories.
 * In the editor they are categories whose id starts with `marker:`. Pure.
 */
import { slug } from "./draft";
import { freeId } from "./routes";
import type { Category, Point, Project, Scene, Shape } from "./types";

export const GROUP = "marker:";
export const isGroup = (c: Pick<Category, "id">) => c.id.startsWith(GROUP);

export const PIN_STYLES = [
  { value: "label", label: "Name on a pill" },
  { value: "badge", label: "Icon on a coloured disc" },
  { value: "glyph", label: "Icon on a see-through disc" },
  { value: "dot", label: "Small dot, name on hover" },
] as const;
export type PinStyle = (typeof PIN_STYLES)[number]["value"];
/** Disc sizes where the group doesn't set one (the POC site's own). */
export const PIN_SIZE: Record<PinStyle, number> = { label: 22, badge: 34, glyph: 30, dot: 24 };

const COLORS = ["#2563eb", "#16a34a", "#d97706", "#db2777", "#7c3aed", "#0891b2", "#dc2626", "#475569"];

/** A new group, with an id made from its name. */
export function newGroup(project: Project, label: string, look: Partial<Category> = {}): Category {
  const used = new Set(project.categories.map((c) => c.id));
  const base = GROUP + slug(label);
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return { id, label, color: COLORS[project.categories.filter(isGroup).length % COLORS.length], icon: "builtin:landmark", pinStyle: "badge", ...look };
}

export const pinsIn = (project: Project, id: string) => project.scenes.reduce((n, s) => n + s.shapes.filter((x) => x.kind === "pin" && x.category === id).length, 0);

/** Do visitors get the bar that shows / hides groups of pins on this scene? The
 *  scene's own choice, else from two groups (one, for the editor's own projects). */
export const hasGroupBar = (project: Project, scene: Scene) =>
  scene.look?.markerFilter ?? new Set(scene.shapes.flatMap((s) => (s.kind === "pin" && s.category ? [s.category] : []))).size >= (project.contract ? 2 : 1);

/** The categories a shape can have: in the POC site's format, pins have groups and outlines have filters. */
export const categoriesFor = (project: Project, kinds: Shape["kind"][]): Category[] => {
  if (!project.contract) return project.categories;
  const pins = kinds.every((k) => k === "pin"), none = kinds.every((k) => k !== "pin");
  return project.categories.filter((c) => (pins ? isGroup(c) || !c.id.includes(":") : none ? !isGroup(c) : false));
};

/** A pin of a group, named after it until it's given its own name. */
export function groupPin(scene: Scene, group: Category, point: Point): Shape {
  const base = group.id.slice(GROUP.length);
  const used = new Set(scene.shapes.map((s) => s.id));
  let n = 1;
  while (used.has(`${base}-${n}`)) n++;
  return { id: freeId(scene, `${base}-${n}`), label: group.label, kind: "pin", points: [point], category: group.id };
}
