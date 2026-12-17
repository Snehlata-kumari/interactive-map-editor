import { unitAt } from "./orbit.mjs";
import type { Orbit, Point, Shape, ShapeKey } from "./types";

/** An orbit scene's shapes as drawn on a frame: units with a `slot` placed on
 *  the measured building there, shapes with `keys` at their outline for that
 *  frame; those facing away / hidden there left out. Others stay as they are. */
export function placeOnOrbit(orbit: Orbit, shapes: Shape[], frame: number): Shape[] {
  return shapes.flatMap((s) => {
    if (s.slot && orbit.tower) {
      const points = unitAt(orbit.tower, s.slot, frame) as Point[] | null;
      return points ? [{ ...s, points }] : [];
    }
    if (!s.keys?.length) return [s];
    const points = outlineAt(s.keys, frame);
    return points ? [{ ...s, points }] : [];
  });
}

/** The key on `frame` and the ones either side of it (keys sorted by frame). */
function around(keys: ShapeKey[], frame: number) {
  let before: ShapeKey | undefined, after: ShapeKey | undefined;
  for (const k of keys) {
    if (k.frame <= frame) before = k;
    else if (!after) after = k;
  }
  return { before, after };
}

/** A keyed shape's outline on a frame, or null where it is hidden. It
 *  appears on its first key (hidden before it, so a unit drawn from frame 80
 *  isn't also shown on frames 0–79); between two keys with the same number
 *  of points it moves smoothly; otherwise it holds the key before. */
export function outlineAt(keys: ShapeKey[], frame: number): Point[] | null {
  const { before, after } = around(keys, frame);
  if (!before) return null;
  const a = before.points;
  if (!a?.length) return null;
  const b = after?.points;
  if (before.frame === frame || !after || !b || b.length !== a.length) return a;
  const t = (frame - before.frame) / (after.frame - before.frame);
  return a.map(([x, y], i) => [+(x + (b[i][0] - x) * t).toFixed(2), +(y + (b[i][1] - y) * t).toFixed(2)]);
}

/** Where a keyed shape stands on a frame: its own outline there ("key"),
 *  moving between two ("between"), held from an earlier one, or hidden. */
export function keyState(keys: ShapeKey[] | undefined, frame: number): "key" | "hidden-key" | "between" | "held" | "hidden" {
  if (!keys?.length) return "held";
  const { before, after } = around(keys, frame);
  if (before?.frame === frame) return before.points?.length ? "key" : "hidden-key";
  if (!before) return "hidden";
  if (!before.points?.length) return "hidden";
  return after?.points?.length === before.points.length ? "between" : "held";
}

/** `keys` with `key` in place of any on its frame (sorted). */
const withKey = (keys: ShapeKey[], key: ShapeKey) =>
  [...keys.filter((k) => k.frame !== key.frame), key].sort((a, b) => a.frame - b.frame);

/** A copy of the first outline as `points`, for the still image and lists. */
const withPoints = (shape: Shape, keys: ShapeKey[]): Shape => {
  const first = keys.find((k) => k.points?.length)?.points ?? shape.points;
  return { ...shape, keys: keys.length ? keys : undefined, points: first };
};

/** `shape` with `points` as its outline on `frame`. A shape not keyed yet
 *  keeps its old outline as frame 0's (the scene image is the first frame). */
export function setOutline(shape: Shape, frame: number, points: Point[]): Shape {
  const keys = shape.keys?.length ? shape.keys : frame === 0 ? [] : [{ frame: 0, points: shape.points }];
  return withPoints(shape, withKey(keys, { frame, points }));
}

/** Hide the shape from `frame` (until its next key), or show it there again
 *  with the outline it would have had. */
export function setHidden(shape: Shape, frame: number, hidden: boolean): Shape {
  const keys = shape.keys ?? [];
  if (hidden) return withPoints(shape, withKey(keys.length ? keys : [{ frame: 0, points: shape.points }], { frame }));
  const here = keys.find((k) => k.frame === frame);
  const rest = keys.filter((k) => k !== here);
  // Showing: the outline from the nearest visible key before (else after).
  const near = [...rest].reverse().find((k) => k.frame < frame && k.points?.length) ?? rest.find((k) => k.points?.length);
  const points = near?.points ?? shape.points;
  return withPoints(shape, withKey(rest, { frame, points }));
}

/** Drop the key on `frame`: the frame then follows the keys either side. */
export function removeKey(shape: Shape, frame: number): Shape {
  return withPoints(shape, (shape.keys ?? []).filter((k) => k.frame !== frame));
}

/** Keys moved to the same place in a video turned in `to` steps instead of `from`. */
export function rescaleKeys(shapes: Shape[], from: number, to: number): Shape[] {
  if (from === to || from < 2 || to < 2) return shapes;
  return shapes.map((s) => {
    if (!s.keys?.length) return s;
    const keys = s.keys.map((k) => ({ ...k, frame: Math.round((k.frame * (to - 1)) / (from - 1)) }));
    // Two keys landing on one frame: keep the later.
    return { ...s, keys: keys.filter((k, i) => keys.findLastIndex((q) => q.frame === k.frame) === i) };
  });
}

/** The frames a shape is drawn on (an unkeyed one: from frame 0). */
const keysOf = (s: Shape): ShapeKey[] => (s.keys?.length ? s.keys : [{ frame: 0, points: s.points }]);

/**
 * Several shapes that take turns on a turning building (one per side or per
 * stretch of frames, each hidden where the next appears) as one shape: the
 * one shown first keeps its id, label and details and gets every outline;
 * the others are gone. Refused (`error`) when two show on the same frame,
 * or a shape is placed on a measured building (`slot`).
 */
export function combineTurning(shapes: Shape[]): { shape: Shape; removed: string[] } | { error: string } {
  if (shapes.length < 2) return { error: "Select two or more shapes to combine" };
  const slotted = shapes.find((s) => s.slot);
  if (slotted) return { error: `${slotted.id} is placed on the measured building, so it can't be combined` };
  const frames = [...new Set(shapes.flatMap((s) => keysOf(s).map((k) => k.frame)))].sort((a, b) => a - b);
  // Showing only changes on a drawn frame: checking those checks them all.
  const keys: ShapeKey[] = [];
  let from: Shape | undefined; // the shape the last key came from
  for (const frame of frames) {
    const showing = shapes.flatMap((s) => {
      const points = outlineAt(keysOf(s), frame);
      return points ? [{ s, points }] : [];
    });
    if (showing.length > 1) {
      return { error: `${showing[0].s.id} and ${showing[1].s.id} both show on frame ${frame + 1} — hide one there first, or select only shapes that take turns` };
    }
    const next = showing[0];
    // One hidden key per hidden stretch; none before the first outline.
    if (!next && (!keys.length || !keys[keys.length - 1].points)) continue;
    // One shape's outline straight after another's: it held until here, so
    // hold it on the frame before (else it would now glide into the next).
    const last = keys[keys.length - 1];
    if (next && last?.points && from !== next.s && frame - last.frame > 1) {
      keys.push({ frame: frame - 1, points: outlineAt(keysOf(from!), frame - 1)! });
    }
    keys.push(next ? { frame, points: next.points } : { frame });
    from = next?.s;
  }
  const first = shapes.find((s) => outlineAt(keysOf(s), keys[0].frame)) ?? shapes[0];
  return { shape: withPoints(first, keys), removed: shapes.filter((s) => s !== first).map((s) => s.id) };
}
