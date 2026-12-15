import { unitAt } from "./orbit.mjs";
import type { Orbit, Point, Shape } from "./types";

/** An orbit scene's shapes as drawn on a frame: units with a `slot` placed on
 *  the building there, those facing away left out. Others stay as they are. */
export function placeOnOrbit(orbit: Orbit, shapes: Shape[], frame: number): Shape[] {
  return shapes.flatMap((s) => {
    if (!s.slot) return [s];
    const points = unitAt(orbit.tower, s.slot, frame) as Point[] | null;
    return points ? [{ ...s, points }] : [];
  });
}
