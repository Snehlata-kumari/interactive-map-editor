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
function untraced(shape: Shape) {
  const onGrid = (v: number) => Math.abs((v - 1) / 4 - Math.round((v - 1) / 4)) < 0.001;
  if (shape.kind === "pin") return onGrid(shape.points[0][0] - 1.5) && onGrid(shape.points[0][1] - 1.5);
  if (shape.kind !== "polygon" || shape.points.length !== 4) return false;
  const [[x, y], b, c, d] = shape.points;
  return onGrid(x) && onGrid(y) && [b[0] - x, c[0] - x, c[1] - y, d[1] - y].every((v) => Math.abs(v - 3) < 0.001) && b[1] === y && d[0] === x;
}

export function findings(project: Project): FindingGroup[] {
  const ids = new Set(project.scenes.map((s) => s.id));
  const group = (id: string, level: FindingGroup["level"], title: string, hint: string): FindingGroup => ({ id, level, title, hint, items: [] });
  const start = group("start", "fix", "No start scene", "Choose it in the Project tab, so visitors have somewhere to begin.");
  const broken = group("broken", "fix", "Links that lead nowhere", "These open a scene that no longer exists.");
  const todo = group("untraced", "fix", "Still to trace", "These are placeholders in the top left corner: draw them where they belong.");
  const empty = group("empty", "check", "Scenes with nothing marked", "Visitors can't click anything here.");
  const lost = group("unreachable", "check", "Scenes visitors can't reach", "No link leads here from the start scene.");
  const bare = group("bare", "check", "Areas with no category, link or details", "Clicking them tells the visitor nothing.");

  if (project.scenes.length && !ids.has(project.startScene)) start.items.push({ scene: project.scenes[0].id });

  for (const scene of project.scenes) {
    if (!scene.shapes.length) empty.items.push({ scene: scene.id });
    for (const shape of scene.shapes) {
      const at = { scene: scene.id, shape: shape.id };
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

  // Template projects also reach scenes in ways the editor doesn't hold (floor lists, angles), so only our own are checked.
  if (!project.contract && ids.has(project.startScene)) {
    const links = new Map(project.scenes.map((s) => [s.id, s.shapes.flatMap((x) => (x.link ? [x.link] : []))]));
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

  return [start, broken, todo, empty, lost, bare].filter((g) => g.items.length);
}
