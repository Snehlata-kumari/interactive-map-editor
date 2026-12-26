/**
 * Copy and paste of shapes, within a scene or into another. Pure.
 */
import { boundingBox, round2 } from "./geometry";
import { freeId, isRoute, placesOf } from "./routes";
import type { Point, Scene, Shape } from "./types";

export interface Clipboard {
  sceneId: string;
  shapes: Shape[];
}

/** The selection, plus the routes between two selected places. */
export function copyShapes(scene: Scene, ids: string[]): Clipboard | undefined {
  const picked = new Set(ids);
  const shapes = scene.shapes.filter((s) => !s.slot && (picked.has(s.id) || (isRoute(s) && picked.has(s.route.from) && picked.has(s.route.to))));
  return shapes.length ? { sceneId: scene.id, shapes: structuredClone(shapes) } : undefined;
}

/**
 * The clipboard as new shapes for `scene`. An id stays when it is free there,
 * else `makeId` gives the next one. `at` puts the middle of the copy on that
 * spot; without it, a copy into the same scene is shifted a little so it can be
 * seen. A route whose two places are neither copied nor in the scene is left out.
 */
export function pasteShapes(scene: Scene, clip: Clipboard, makeId: (preferred?: string) => string, at?: Point): { shapes: Shape[]; skipped: number } {
  const places = clip.shapes.filter((s) => !isRoute(s));
  const all = (places.length ? places : clip.shapes).flatMap((s) => s.points);
  const box = boundingBox(all);
  const step = clip.sceneId === scene.id ? 1 : 0;
  const dx = at ? at[0] - (box.minX + box.width / 2) : step;
  const dy = at ? at[1] - (box.minY + box.height / 2) : step;
  const move = (points: Point[]): Point[] => points.map(([x, y]) => [round2(x + dx), round2(y + dy)]);

  const newIds = new Map<string, string>();
  const shapes: Shape[] = places.map((s) => {
    const id = makeId(s.id);
    newIds.set(s.id, id);
    const { link, ...rest } = structuredClone(s);
    return { ...rest, locked: undefined, keys: undefined, id, label: s.label === s.id ? id : s.label, points: move(s.points), ...(link && link !== scene.id && { link }) };
  });

  const here = new Set(placesOf(scene).map((s) => s.id));
  let skipped = 0;
  for (const s of clip.shapes.filter(isRoute)) {
    const end = (id: string) => newIds.get(id) ?? (here.has(id) ? id : undefined);
    const from = end(s.route.from), to = end(s.route.to);
    if (!from || !to) {
      skipped++;
      continue;
    }
    const id = freeId({ ...scene, shapes: [...scene.shapes, ...shapes] }, `${from}-to-${to}`);
    shapes.push({ ...structuredClone(s), locked: undefined, id, points: move(s.points), route: { ...s.route, from, to } });
  }
  return { shapes, skipped };
}
