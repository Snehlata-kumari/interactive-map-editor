import type { Project, Scene, Shape } from "../lib/types.ts";

export const near = (a: number, b: number, eps = 1e-6, what = "") => {
  if (!(Math.abs(a - b) < eps)) throw new Error(`${what} ${a} is not ${b} (±${eps})`);
};

/** A square polygon at (x, y), `size` percent wide. */
export const poly = (id: string, x = 10, y = 10, size = 10, extra: Partial<Shape> = {}): Shape => ({
  id,
  label: id,
  kind: "polygon",
  points: [[x, y], [x + size, y], [x + size, y + size], [x, y + size]],
  ...extra,
});

export const scene = (id: string, shapes: Shape[] = [], extra: Partial<Scene> = {}): Scene => ({ id, title: id, image: `/scenes/${id}.jpg`, width: 1000, height: 800, shapes, ...extra });

export const project = (scenes: Scene[], extra: Partial<Project> = {}): Project => ({ title: "Test", startScene: scenes[0]?.id ?? "", categories: [], scenes, ...extra });
