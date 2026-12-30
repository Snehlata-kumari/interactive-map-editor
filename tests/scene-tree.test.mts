import assert from "node:assert/strict";
import { test } from "node:test";
import { sceneTree } from "../lib/scene-tree.ts";
import type { Project } from "../lib/types.ts";

const project = (links: Record<string, string[]>, startScene: string) =>
  ({
    startScene,
    scenes: Object.entries(links).map(([id, to]) => ({ id, shapes: to.map((link) => ({ link })) })),
  }) as unknown as Project;
const rows = (p: Project) => sceneTree(p).map((r) => `${"-".repeat(r.depth)}${r.scene.id}`);

test("scenes nest under the one that links to them, back links ignored", () => {
  assert.deepEqual(rows(project({ flat: ["tower"], tower: ["flat", "home"], home: ["tower"], lone: [] }, "home")), ["home", "-tower", "--flat", "lone"]);
});

test("scenes that only link to each other are still listed once", () => {
  assert.deepEqual(rows(project({ start: [], a: ["b"], b: ["a", "gone"] }, "start")), ["start", "a", "-b"]);
});
