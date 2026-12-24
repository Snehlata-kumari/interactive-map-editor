/**
 * How a scene looks on the POC site: the contract's display settings of a
 * scene (blinking, highlights, name cards…), held as `scene.look`. Pure.
 */
import type { ContractProject } from "@/contract/schema.ts";
import type { PlotStyle, Project, Scene } from "./types";

export const LOOK_KEYS = ["fit", "hotspotStyle", "hotspotColor", "hotspotRings", "hotspotOpacity", "hotspotBlink", "showLabels", "labelStyle", "markerFilter", "explore"] as const;
export type SceneLook = Partial<Pick<ContractProject["scenes"][number], (typeof LOOK_KEYS)[number]>>;

/** The settings a preset sets (the others stay as they are). */
const SHAPE_KEYS = ["hotspotStyle", "hotspotColor", "hotspotRings", "hotspotOpacity", "hotspotBlink", "showLabels", "labelStyle"] as const;

/** Ready looks, each as a POC uses it. */
export const LOOKS: { id: string; label: string; look: SceneLook }[] = [
  { id: "plots", label: "Coloured areas", look: { hotspotStyle: "fill" } },
  { id: "plots-blink", label: "Coloured areas, blinking", look: { hotspotStyle: "fill", hotspotBlink: true } },
  { id: "cards", label: "Blinking buildings with name cards", look: { hotspotStyle: "outline", hotspotColor: "#f59e0b", hotspotBlink: true, showLabels: true, labelStyle: "callout" } },
  { id: "cards-white", label: "White blinking buildings with name cards", look: { hotspotStyle: "outline", hotspotColor: "#ffffff", hotspotOpacity: { rest: 0.3, lit: 0.55, stroke: 1 }, hotspotBlink: true, showLabels: true, labelStyle: "callout" } },
  { id: "rings", label: "Blinking markers with names", look: { hotspotStyle: "outline", hotspotColor: "#f59e0b", hotspotRings: true, showLabels: true } },
  { id: "outline", label: "White outlines with names", look: { hotspotStyle: "outline", showLabels: true } },
  { id: "plan", label: "Floor plan: coloured units with names", look: { hotspotStyle: "fill", showLabels: true } },
  { id: "floors", label: "Hidden, highlighted on hover", look: { hotspotStyle: "hidden", hotspotColor: "#ffffff", hotspotOpacity: { rest: 0, lit: 0.55 } } },
];

const clean = (look: SceneLook): SceneLook => Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined));
const shapePart = (look: SceneLook) => JSON.stringify(SHAPE_KEYS.map((k) => (typeof look[k] === "string" ? (look[k] as string).toLowerCase() : look[k] || null)));

/** The ready look these settings are, if any. */
export const lookId = (look: SceneLook) => LOOKS.find((l) => shapePart(l.look) === shapePart({ hotspotStyle: "fill", ...look }))?.id;

export const withPreset = (look: SceneLook, id: string): SceneLook =>
  clean({ ...look, ...Object.fromEntries(SHAPE_KEYS.map((k) => [k, undefined])), ...LOOKS.find((l) => l.id === id)?.look });

/** The editor's own Plot look, as near as the POC site has it. */
function fromStyle(style: PlotStyle): SceneLook {
  const filled = style.fillOpacity !== undefined || style.hoverFillOpacity !== undefined || style.strokeWidth !== undefined;
  return clean({
    hotspotStyle: filled ? "fill" : undefined,
    hotspotOpacity: filled ? { rest: style.fillOpacity ?? 0.45, lit: style.hoverFillOpacity ?? 0.7, stroke: style.strokeWidth === 0 ? 0 : 0.9 } : undefined,
    showLabels: style.label === "always" || undefined,
  });
}

/** A scene's look: its own settings, else what its Plot look says. */
export const lookOf = (project: Pick<Project, "style">, scene: Pick<Scene, "look" | "style">): SceneLook => scene.look ?? fromStyle({ ...project.style, ...scene.style });

/** The project with a scene's look changed (undefined clears a setting). */
export const withLook = (project: Project, sceneId: string, patch: SceneLook): Project => ({
  ...project,
  scenes: project.scenes.map((s) => (s.id === sceneId ? { ...s, look: clean({ ...lookOf(project, s), ...patch }) } : s)),
});

/** A project saved before the editor knew looks, films and sides: each scene's from the file it came from. */
export function fillLooks(project: Project, base: ContractProject | undefined): Project {
  const from = new Map((base?.scenes ?? []).map((s) => [s.id, s]));
  const lacks = (s: Scene) => {
    const was = from.get(s.id);
    return !!was && (!s.look || (!s.films && !!was.films) || (!s.angles && !!was.angles));
  };
  if (!project.scenes.some(lacks)) return project;
  return { ...project, scenes: project.scenes.map((s) => (lacks(s) ? { ...s, look: s.look ?? sceneLook(from.get(s.id)!), films: s.films ?? from.get(s.id)!.films, angles: s.angles ?? from.get(s.id)!.angles } : s)) };
}

/** The look settings of a scene in the contract's format. */
export const sceneLook = (s: ContractProject["scenes"][number]): SceneLook => clean(Object.fromEntries(LOOK_KEYS.map((k) => [k, s[k]])));
