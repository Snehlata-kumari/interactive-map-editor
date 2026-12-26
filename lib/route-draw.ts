/**
 * Drawing a route bit by bit for visitors. Pure.
 */
import type { Point } from "./types";

/** The first `t` (0–1) of a line, by length. `aspect` = image width / height,
 *  so a percent across counts as much ground as it covers. */
export function partialLine(points: Point[], t: number, aspect: number): Point[] {
  if (t >= 1 || points.length < 2) return points;
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot((x - points[i][0]) * aspect, y - points[i][1]));
  let left = Math.max(0, t) * lengths.reduce((a, b) => a + b, 0);
  const out: Point[] = [points[0]];
  for (const [i, length] of lengths.entries()) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1];
    if (left < length) {
      const k = left / length;
      out.push([ax + (bx - ax) * k, ay + (by - ay) * k]);
      break;
    }
    out.push([bx, by]);
    left -= length;
  }
  return out;
}
