/**
 * What is still unfinished in a project, for the Progress dialog
 * (components/organisms/editor/progress-dialog.tsx). Pure. These checks fit
 * any project; a template project's own checks (lib/template-data.ts) are
 * added by the dialog.
 */
import type { Project, Shape } from "./types";

export interface Finding {
  scene: string;
  /** Absent when the finding is about the whole scene. */
  shape?: string;
  /** Extra words after the name ("opens “x”, which doesn't exist"). */
  note?: string;
}

export interface FindingGroup {
  id: string;
  /** "fix" = do before publishing, "check" = may be on purpose. */
  level: "fix" | "check";
  title: string;
  hint: string;
  items: Finding[];
}

/** The small square (or the marker in its middle) a template project puts an item in until it is traced (lib/project-init.ts). */
export function untraced(shape: Shape) {
  const onGrid = (v: number) => Math.abs((v - 1) / 4 - Math.round((v - 1) / 4)) < 0.001;
  if (!shape.points.length) return false; // a shape with no points is reported as "too few points", not placed
  if (shape.kind === "pin") return onGrid(shape.points[0][0] - 1.5) && onGrid(shape.points[0][1] - 1.5);
  if (shape.kind !== "polygon" || shape.points.length !== 4) return false;
  const [[x, y], b, c, d] = shape.points;
  return onGrid(x) && onGrid(y) && [b[0] - x, c[0] - x, c[1] - y, d[1] - y].every((v) => Math.abs(v - 3) < 0.001) && b[1] === y && d[0] === x;
}

/** The placeholder a new outline (or pin) is for: the one selected, if it is one of that kind. */
export function placeholderFor(shapes: Shape[], selected: string[], kind: Shape["kind"]): Shape | undefined {
  const shape = selected.length === 1 ? shapes.find((s) => s.id === selected[0]) : undefined;
  return shape && shape.kind === kind && untraced(shape) ? shape : undefined;
}

/** The placeholders of its kind left after it, in the list's order, starting over at the end. */
export function placeholdersAfter(shapes: Shape[], shape: Shape): Shape[] {
  const at = shapes.indexOf(shape);
  return [...shapes.slice(at + 1), ...shapes.slice(0, at)].filter((s) => s.kind === shape.kind && untraced(s));
}

export function findings(project: Project): FindingGroup[] {
  const ids = new Set(project.scenes.map((s) => s.id));
  const group = (id: string, level: FindingGroup["level"], title: string, hint: string): FindingGroup => ({ id, level, title, hint, items: [] });
  const start = group("start", "fix", "No start scene", "Choose it in the Project tab, so visitors have somewhere to begin.");
  const broken = group("broken", "fix", "Links that lead nowhere", "These open a scene that no longer exists.");
  const todo = group("untraced", "fix", "Still to trace", "These are placeholders in the top left corner: click one, then draw it with Polygon or Wand (Pin for a marker); the next one follows.");
  const empty = group("empty", "check", "Scenes with nothing marked", "Visitors can't click anything here.");
  const lost = group("unreachable", "check", "Scenes visitors can't reach", "No link leads here from the start scene.");
  const dupScene = group("dup-scene", "fix", "Scenes sharing a URL name", "Only one of them can be served at that address.");
  const dupShape = group("dup-shape", "fix", "Shapes sharing an ID in one scene", "An ID is what the client's data is matched on: each shape on a scene needs its own.");
  const outside = group("outside", "fix", "Shapes outside the picture", "Some points sit beyond the edge of the scene image.");
  const thin = group("thin", "fix", "Shapes with too few points", "An area needs 3 points, a line 2.");
  const badCategory = group("category", "fix", "Shapes in a category that doesn't exist", "Delete the category from the shape or add it in the Project tab.");
  const noImage = group("no-image", "fix", "Scenes without a picture", "Add an image, or the visitor sees an empty scene.");
  const shared = group("shared-id", "check", "IDs used on more than one scene", "Fine when one hotspot shows on a plan and its floor (they share data); otherwise a copy-paste leftover.");
  const bare = group("bare", "check", "Areas with no category, link or details", "Clicking them tells the visitor nothing.");

  if (project.scenes.length && !ids.has(project.startScene)) start.items.push({ scene: project.scenes[0].id });

  const categories = new Set(project.categories.map((c) => c.id));
  const sceneSeen = new Set<string>();
  const onScenes = new Map<string, string[]>();
  for (const scene of project.scenes) {
    if (sceneSeen.has(scene.id)) dupScene.items.push({ scene: scene.id, note: `“${scene.title}” repeats “${scene.id}”` });
    sceneSeen.add(scene.id);
    if (!scene.image?.trim() || !(scene.width > 0) || !(scene.height > 0)) noImage.items.push({ scene: scene.id });
    if (!scene.shapes.length) empty.items.push({ scene: scene.id });
    const inScene = new Set<string>();
    for (const shape of scene.shapes) {
      const at = { scene: scene.id, shape: shape.id };
      if (inScene.has(shape.id)) dupShape.items.push(at);
      inScene.add(shape.id);
      onScenes.set(shape.id, [...(onScenes.get(shape.id) ?? []), scene.id]);
      if (shape.points.length < (shape.kind === "polygon" ? 3 : shape.kind === "line" ? 2 : 1)) thin.items.push(at);
      if (shape.points.some(([x, y]) => !(x >= 0 && x <= 100 && y >= 0 && y <= 100))) outside.items.push(at);
      if (shape.category && !categories.has(shape.category)) badCategory.items.push({ ...at, note: `“${shape.category}”` });
      if (shape.link && !ids.has(shape.link)) broken.items.push({ ...at, note: `opens “${shape.link}”` });
      if (untraced(shape)) todo.items.push(at);
      else if (
        shape.kind === "polygon" &&
        !shape.hidden &&
        !shape.link &&
        !shape.category &&
        !shape.description &&
        !shape.info &&
        !shape.image &&
        !shape.url &&
        !shape.data &&
        !project.details?.[shape.id]
      )
        bare.items.push(at);
    }
  }

  // Template projects also reach scenes in ways the editor doesn't hold (floor lists), so only our own are checked.
  if (!project.contract && ids.has(project.startScene)) {
    const links = new Map(project.scenes.map((s) => [s.id, [...s.shapes.flatMap((x) => (x.link ? [x.link] : [])), ...(s.angles ?? []).map((a) => a.scene)]]));
    const seen = new Set<string>();
    const queue = [project.startScene];
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id) || !ids.has(id)) continue;
      seen.add(id);
      queue.push(...links.get(id)!);
    }
    lost.items = project.scenes.filter((s) => !seen.has(s.id)).map((s) => ({ scene: s.id }));
  }

  for (const [id, scenes] of onScenes) if (scenes.length > 1) shared.items.push({ scene: scenes[0], shape: id, note: `also on ${scenes.slice(1).join(", ")}` });

  return [start, dupScene, dupShape, noImage, broken, outside, thin, badCategory, todo, empty, lost, shared, bare].filter((g) => g.items.length);
}
