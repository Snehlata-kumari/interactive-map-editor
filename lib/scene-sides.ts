/** Front / back view: scenes that show one place from its sides. Each of them lists them all (the contract's `angles`). Pure. */
import type { Project, Scene } from "./types";

export type Side = NonNullable<Scene["angles"]>[number];

const same = (a: Side[], b: Side[]) => a.length === b.length && a.every((x, i) => x.scene === b[i].scene && x.label === b[i].label);

/** The project with exactly these sides joined (fewer than two: none). They leave any
 *  other group they were in, and scenes no longer listed keep no link to them. */
export function withSides(project: Project, sceneId: string, sides: Side[]): Project {
  const group = sides.length > 1 ? sides : [];
  const before = new Set([sceneId, ...(project.scenes.find((s) => s.id === sceneId)?.angles ?? []).map((a) => a.scene)]);
  const listed = new Set(group.map((a) => a.scene));
  return {
    ...project,
    scenes: project.scenes.map((s) => {
      if (listed.has(s.id)) return { ...s, angles: group };
      if (before.has(s.id)) return s.angles?.length ? { ...s, angles: [] } : s;
      return withoutSides(s, (id) => listed.has(id));
    }),
  };
}

function withoutSides(s: Scene, gone: (id: string) => boolean): Scene {
  if (!s.angles) return s;
  const left = s.angles.filter((a) => !gone(a.scene));
  return same(left, s.angles) ? s : { ...s, angles: left.length > 1 ? left : [] };
}

/** A scene after another was deleted (`to` undefined) or given a new id. */
export const sidesAfter = (s: Scene, from: string, to?: string): Scene =>
  to ? (s.angles?.some((a) => a.scene === from) ? { ...s, angles: s.angles.map((a) => (a.scene === from ? { ...a, scene: to } : a)) } : s) : withoutSides(s, (id) => id === from);

/** A free name for the next side. */
export const sideLabel = (sides: Side[]) => ["Front View", "Back View", "Left View", "Right View"].find((l) => !sides.some((s) => s.label === l)) ?? `View ${sides.length + 1}`;
