import type { Project, Scene } from "./types";

/** A scene's parent is the first scene with a shape linking to it — there is
 *  no separate "parent" field to keep in sync. */
export function parentOf(project: Project, sceneId: string): Scene | undefined {
  return project.scenes.find(
    (s) => s.id !== sceneId && s.shapes.some((shape) => shape.link === sceneId),
  );
}

/** Start scene -> … -> this scene, for the breadcrumb. */
export function ancestry(project: Project, sceneId: string): Scene[] {
  const chain: Scene[] = [];
  const seen = new Set<string>();
  let scene = project.scenes.find((s) => s.id === sceneId);
  while (scene && !seen.has(scene.id)) {
    seen.add(scene.id);
    chain.unshift(scene);
    scene = parentOf(project, scene.id);
  }
  return chain;
}

/** Every scene once, each under the nearest scene (from the start) that links
 *  to it, in display order. `children`: it has rows nested under it. */
export function sceneTree(project: Project): { scene: Scene; depth: number; children: boolean }[] {
  const byId = new Map(project.scenes.map((s) => [s.id, s]));
  const kids = new Map<string, Scene[]>();
  const seen = new Set<string>();
  const roots: Scene[] = [];
  const grow = (root: Scene) => {
    if (seen.has(root.id)) return;
    seen.add(root.id);
    roots.push(root);
    const queue = [root];
    for (const scene of queue) {
      for (const { link } of scene.shapes) {
        const next = link ? byId.get(link) : undefined;
        if (!next || seen.has(next.id)) continue;
        seen.add(next.id);
        kids.set(scene.id, [...(kids.get(scene.id) ?? []), next]);
        queue.push(next);
      }
    }
  };
  const start = byId.get(project.startScene);
  if (start) grow(start);
  // Then scenes nothing links to, then any left in a loop of their own.
  for (const s of project.scenes) if (!parentOf(project, s.id)) grow(s);
  project.scenes.forEach(grow);

  const rows: { scene: Scene; depth: number; children: boolean }[] = [];
  const walk = (scene: Scene, depth: number) => {
    const below = kids.get(scene.id) ?? [];
    rows.push({ scene, depth, children: below.length > 0 });
    for (const child of below) walk(child, depth + 1);
  };
  for (const root of roots) walk(root, 0);
  return rows;
}

/** A scene's name in lists: its title, with the id when another scene has the same title. */
export function sceneName(scenes: Scene[], scene: Scene) {
  return scenes.some((s) => s.id !== scene.id && s.title === scene.title) ? `${scene.title} (${scene.id})` : scene.title;
}

export const sceneHref = (id: string) => `/scene/${encodeURIComponent(id)}`;

/** Fill colour for a shape: its own colour, else its category's, else neutral. */
export function shapeColor(project: Pick<Project, "categories">, shape: { color?: string; category?: string }) {
  return (
    shape.color ||
    project.categories.find((c) => c.id === shape.category)?.color ||
    "#64748b"
  );
}
