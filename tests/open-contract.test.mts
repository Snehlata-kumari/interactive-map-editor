/** File → Open on a file in the POC site's format. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateProject } from "../contract/validate.ts";
import type { ContractProject } from "../contract/schema.ts";
import { isContractProject, openContract, toContract } from "../lib/contract-adapter.ts";

const example = () => JSON.parse(readFileSync(new URL("../contract/examples/coral-one-floor-4.v1.json", import.meta.url), "utf8")) as ContractProject;

test("opens as the editor's project, with file paths instead of asset references", () => {
  const file = example();
  assert.ok(isContractProject(file));
  const { project, base } = openContract(file);
  assert.equal(project.startScene, file.rootScene);
  assert.ok(Array.isArray(project.categories));
  assert.ok(project.scenes.every((s) => s.image.startsWith("/") && Array.isArray(s.shapes)));
  assert.ok(!JSON.stringify([project, base.scenes, base.resources]).includes('"asset:'));
});

test("saving what was opened is still a valid file, with or without the original", () => {
  const { project, base } = openContract(example());
  for (const saved of [toContract(project, base), toContract(project)]) {
    const errors = validateProject(saved).filter((i) => i.severity === "error");
    assert.deepEqual(errors, []);
  }
});
