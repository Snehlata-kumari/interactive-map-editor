/**
 * Lining pins up and spacing them evenly. Pure.
 */
import { round2 } from "./geometry";
import type { Point, Shape } from "./types";

export type Arrangement = "left" | "center" | "right" | "top" | "middle" | "bottom" | "spread-x" | "spread-y";

/** The new points of the pins that move (locked ones stay, but count). */
export function arrangePins(shapes: Shape[], how: Arrangement): Record<string, Point[]> {
  const pins = shapes.filter((s) => s.kind === "pin" && s.points.length);
  if (pins.length < 2) return {};
  const axis = how === "left" || how === "center" || how === "right" || how === "spread-x" ? 0 : 1;
  const values = pins.map((s) => s.points[0][axis]);
  const min = Math.min(...values), max = Math.max(...values);

  const target = new Map<string, number>();
  if (how === "spread-x" || how === "spread-y") {
    [...pins]
      .sort((a, b) => a.points[0][axis] - b.points[0][axis])
      .forEach((s, i) => target.set(s.id, min + ((max - min) * i) / (pins.length - 1)));
  } else {
    const value = how === "left" || how === "top" ? min : how === "right" || how === "bottom" ? max : (min + max) / 2;
    pins.forEach((s) => target.set(s.id, value));
  }

  const out: Record<string, Point[]> = {};
  for (const s of pins) {
    const next: Point = [...s.points[0]];
    next[axis] = round2(target.get(s.id)!);
    if (!s.locked && next[axis] !== s.points[0][axis]) out[s.id] = [next];
  }
  return out;
}
