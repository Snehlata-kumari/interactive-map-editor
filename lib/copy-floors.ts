/**
 * Copy outlines from one floor to others (pure; the dialog is
 * components/organisms/editor/copy-floors-dialog.tsx).
 *
 * A unit the floor already has gets only the new outline: its category,
 * details and unit data stay. A unit it doesn't have yet is added with the
 * same category and look, but no details. Other shapes on the floor are left
 * alone. Unit ids follow the floor: mis-101 → mis-201 on floor 2.
 */
import type { Scene, Shape } from "./types";

export interface FloorTarget {
  sceneId: string;
  /** Its floor number, for the new ids; null = keep the ids as they are. */
  floor: number | null;
}

export interface FloorResult {
  scene: Scene;
  /** Ids on the target floor. */
  updated: string[];
  /** Already had exactly these points. */
  unchanged: string[];
  added: string[];
  /** Ids that couldn't be copied (two source shapes wanting the same one…). */
  skipped: string[];
  /** Outlines already on the floor that nothing was copied onto. */
  untouched: number;
}

/** The floor number in a scene's title or id ("Floor 5 · Penthouses" → 5, "tower-b-f12" → 12). */
export function floorOf(scene: Pick<Scene, "id" | "title">): number | null {
  const found =
    scene.title.match(/(?:floor|level)\s*0*(\d+)/i) ?? scene.id.match(/[-_](?:f|floor|level)-?0*(\d+)$/i) ?? scene.title.match(/(\d+)\D*$/);
  return found ? Number(found[1]) : null;
}

/** "mis-1101" on floor 11 → { prefix: "mis-", unit: "01", suffix: "" }; null when the id doesn't carry the floor. */
export function unitParts(id: string, floor: number | null) {
  if (floor === null) return null;
  const found = id.match(/^(.*?)(\d+)(\D*)$/);
  if (!found) return null;
  const [, prefix, digits, suffix] = found;
  const lead = digits.match(new RegExp(`^0*${floor}(\\d+)$`));
  return lead ? { prefix, unit: lead[1], suffix } : null;
}

/** Different width-to-height, so percent outlines would not line up. */
export const differentShape = (a: Scene, b: Scene) => !!(a.width && a.height && b.width && b.height) && Math.abs(a.width / a.height / (b.width / b.height) - 1) > 0.01;

const samePoints = (a: Shape["points"], b: Shape["points"]) => a.length === b.length && a.every(([x, y], i) => x === b[i][0] && y === b[i][1]);

/**
 * One target floor with `shapes` of the source floor copied onto it.
 * `prefix` overrides what new ids start with ("" = automatic: the target's
 * own units', else the source unit's).
 */
export function copyToFloor(shapes: Shape[], sourceFloor: number | null, target: Scene, floor: number | null, prefix = ""): FloorResult {
  const result = [...target.shapes];
  const updated: string[] = [];
  const unchanged: string[] = [];
  const added: string[] = [];
  const skipped: string[] = [];
  const taken = new Set<number>();
  const used = new Set(target.shapes.map((s) => s.id));

  // What the floor's own units start with, when they all agree.
  const own = new Set(target.shapes.flatMap((s) => (s.kind === "polygon" ? (unitParts(s.id, floor)?.prefix ?? []) : [])));
  const ownPrefix = own.size === 1 ? [...own][0] : undefined;

  for (const source of shapes) {
    const from = unitParts(source.id, sourceFloor);
    const number = from && floor !== null ? `${floor}${from.unit}` : null;
    const wanted = from && number ? `${prefix || ownPrefix || from.prefix}${number}${from.suffix}` : source.id;

    // The same unit on this floor: by id, else the only one with that number.
    let at = result.findIndex((s, i) => !taken.has(i) && s.kind === source.kind && s.id === wanted);
    if (at < 0 && from && !prefix) {
      const same = result.flatMap((s, i) => {
        const p = unitParts(s.id, floor);
        return !taken.has(i) && s.kind === source.kind && p && p.unit === from.unit && p.suffix === from.suffix ? [i] : [];
      });
      if (same.length === 1) at = same[0];
    }

    if (at >= 0) {
      taken.add(at);
      if (result[at].locked || samePoints(result[at].points, source.points)) unchanged.push(result[at].id);
      else {
        result[at] = { ...result[at], points: structuredClone(source.points) };
        updated.push(result[at].id);
      }
    } else if (used.has(wanted)) {
      skipped.push(wanted);
    } else {
      used.add(wanted);
      const label = source.label === source.id ? wanted : from && number && source.label === `${sourceFloor}${from.unit}` ? number : source.label;
      const { kind, category, color, style, icon, hidden } = source;
      taken.add(result.length);
      result.push({
        id: wanted,
        label,
        kind,
        points: structuredClone(source.points),
        ...(category && { category }),
        ...(color && { color }),
        ...(style && { style: structuredClone(style) }),
        ...(icon && { icon }),
        ...(hidden && { hidden }),
      });
      added.push(wanted);
    }
  }

  return { scene: { ...target, shapes: result }, updated, unchanged, added, skipped, untouched: target.shapes.length - updated.length - unchanged.length };
}
