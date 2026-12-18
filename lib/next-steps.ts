/**
 * The "What next?" checklist in the editor (components/organisms/editor/next-steps.tsx):
 * the steps of making a map, each ticked once the project shows it is done.
 * Pure. `to` is the tool or panel the step's button opens.
 */
import type { Project, Scene } from "./types";

export type StepTarget = "polygon" | "select" | "project" | "preview" | "save";

export interface NextStep {
  id: string;
  title: string;
  /** What to do, in plain words. */
  text: string;
  done: boolean;
  /** Label of the button that starts the step. */
  action: string;
  to: StepTarget;
}

/** `saved`: the project was saved in this session and nothing changed since.
 *  The link and start-picture steps only appear when there is more than one picture. */
export function nextSteps(project: Project, scene: Scene | undefined, saved: boolean): NextStep[] {
  const shapes = scene?.shapes ?? [];
  const named = shapes.filter((s) => s.label.trim() && s.label !== s.id);
  const categorised = shapes.filter((s) => s.category);
  const several = project.scenes.length > 1;
  const linked = project.scenes.some((s) => s.shapes.some((sh) => sh.link));
  return [
    { id: "trace", title: "Mark the places", text: "Draw an area with Polygon, or click inside it with Wand.", done: shapes.length > 0, action: "Start drawing", to: "polygon" },
    { id: "name", title: "Name them", text: "Click a place and type its name in the right panel.", done: named.length > 0, action: "Pick a place", to: "select" },
    { id: "category", title: "Give them a colour", text: "Choose a category so places of one kind look alike.", done: categorised.length > 0 || project.categories.length === 0, action: "Pick a place", to: "select" },
    ...(several
      ? [
          { id: "link", title: "Connect your pictures", text: "Set “Opens” on a place to take visitors to another picture.", done: linked, action: "Pick a place", to: "select" },
          { id: "start", title: "Choose where visitors begin", text: "Set the start picture in the Project tab.", done: project.scenes.some((s) => s.id === project.startScene), action: "Open Project", to: "project" },
        ] satisfies NextStep[]
      : []),
    { id: "preview", title: "Try it as a visitor", text: "Preview shows exactly what visitors will see.", done: false, action: "Preview", to: "preview" },
    { id: "save", title: "Save", text: "Save keeps your work.", done: saved && shapes.length > 0, action: "Save", to: "save" },
  ];
}
