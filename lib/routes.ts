/**
 * Routes between two places of a scene (the contract's `scene.routes`), drawn
 * in the editor as lines with a `route`: its two ends stay on the places it
 * joins, the points in between are the way it takes. Pure.
 */
import { centroid, round2 } from "./geometry";
import type { Point, Project, Scene, Shape } from "./types";

export const isRoute = (s: Shape): s is Shape & { route: NonNullable<Shape["route"]> } => s.kind === "line" && !!s.route;

/** Where a route meets a place: a pin's point, an outline's centre. */
export const placeOf = (s: Shape): Point => {
  if (s.kind === "pin") return s.points[0];
  const [x, y] = centroid(s.points);
  return [round2(x), round2(y)];
};

/** What a route can start or end at. */
export const placesOf = (scene: Scene): Shape[] => scene.shapes.filter((s) => s.kind !== "line" && s.points.length > 0);

const samePoint = (a: Point | undefined, b: Point) => !!a && a[0] === b[0] && a[1] === b[1];

/**
 * The scene with its routes back on their places after an edit: ends follow a
 * moved place, a renamed place keeps its routes, a deleted one takes them
 * with it. `was` is the scene before the edit (renames are read from it).
 */
export function attachRoutes(scene: Scene, was?: Scene): Scene {
  if (!scene.shapes.some(isRoute)) return scene;
  const places = placesOf(scene);
  const byId = new Map(places.map((s) => [s.id, s]));
  const before = new Map((was ? placesOf(was) : []).map((s) => [s.id, s]));
  // A rename keeps the points array, so it finds the same place under its new id (a swap too).
  const byPoints = new Map(places.map((s) => [s.points, s]));
  const find = (id: string) => {
    const old = before.get(id);
    return (old && byPoints.get(old.points)) ?? byId.get(id);
  };
  let changed = false;
  const shapes = scene.shapes.flatMap((s): Shape[] => {
    if (!isRoute(s)) return [s];
    const from = find(s.route.from), to = find(s.route.to);
    if (!from || !to || from === to) {
      changed = true;
      return [];
    }
    const [a, b, label] = [placeOf(from), placeOf(to), `${from.label} → ${to.label}`];
    const ends = samePoint(s.points[0], a) && samePoint(s.points.at(-1), b) && s.points.length > 1;
    if (ends && s.label === label && s.route.from === from.id && s.route.to === to.id) return [s];
    changed = true;
    return [{ ...s, label, points: ends ? s.points : [a, ...s.points.slice(1, -1), b], route: { ...s.route, from: from.id, to: to.id } }];
  });
  return changed ? { ...scene, shapes } : scene;
}

/** Every scene an edit changed, with its routes attached. */
export function attachAll(next: Project, was: Project): Project {
  if (next === was || next.scenes === was.scenes) return next;
  const old = new Map(was.scenes.map((s) => [s.id, s]));
  let changed = false;
  const scenes = next.scenes.map((s) => {
    const before = old.get(s.id);
    const out = before === s ? s : attachRoutes(s, before);
    changed ||= out !== s;
    return out;
  });
  return changed ? { ...next, scenes } : next;
}

/** A free id starting with `base`. */
export function freeId(scene: Scene, base: string): string {
  const used = new Set(scene.shapes.map((s) => s.id));
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** A new route between two places, straight until its points are drawn. */
export function newRoute(scene: Scene, from: Shape, to: Shape, about: Partial<NonNullable<Shape["route"]>> = {}): Shape {
  return { id: freeId(scene, `${from.id}-to-${to.id}`), label: `${from.label} → ${to.label}`, kind: "line", points: [placeOf(from), placeOf(to)], route: { from: from.id, to: to.id, ...about } };
}

/** The place nearest a point (percent of the image, so stretched on wide ones). */
export function nearest(scene: Scene, at: Point, not?: Shape): Shape | undefined {
  const far = (s: Shape) => {
    const [x, y] = placeOf(s);
    return Math.hypot((x - at[0]) * (scene.width || 1), (y - at[1]) * (scene.height || 1));
  };
  return placesOf(scene).filter((s) => s !== not).sort((a, b) => far(a) - far(b))[0];
}
