import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveUi, DEFAULT_UI } from "../contract/ui.ts";
import { validateProject } from "../contract/validate.ts";
import type { ContractProject } from "../contract/schema.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";
import { validateAgainstTemplate, validateTemplate, type ContractTemplate } from "../lib/templates/manifest.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")) as unknown;
const template = read("../templates/floors-first/template.json") as ContractTemplate;
const sample = read("../templates/floors-first/sample/project.json") as ContractProject;

test("no ui block = the standard layout, filters closed on phones", () => {
  const { desktop, mobile } = resolveUi(undefined);
  assert.deepEqual(desktop, DEFAULT_UI);
  assert.deepEqual(mobile, { ...DEFAULT_UI, filter: { ...DEFAULT_UI.filter, collapsed: true } });
});

test("preset < components < mobile", () => {
  const { desktop, mobile } = resolveUi({
    preset: "map-only",
    components: { legend: { visible: true, position: "bottom-left" } },
    mobile: { legend: { visible: false } },
  });
  assert.equal(desktop.filter.visible, false);
  assert.deepEqual(desktop.legend, { visible: true, position: "bottom-left" });
  assert.deepEqual(mobile.legend, { visible: false, position: "bottom" });
});

test("the sample is valid, and its files exist", () => {
  assert.deepEqual(validateProject(sample), []);
  assert.deepEqual(validateAgainstTemplate(sample, template), []);
  const files = new Set(JSON.stringify(sample).match(/(?<=")\/projects\/[^"]+/g));
  assert.ok(files.size > 10);
  assert.deepEqual([...files].filter((f) => !existsSync(new URL(`../public${f}`, import.meta.url))), []);
});

test("a layout outside the template's choices is refused", () => {
  const narrow = { ...template, uiComponents: template.uiComponents!.filter((c) => c.id !== "legend").map((c) => (c.id === "filter" ? { ...c, positions: ["left"] } : c)) };
  const issues = validateAgainstTemplate({ ...sample, ui: { components: { filter: { position: "right" }, legend: { visible: false } } } }, narrow);
  assert.deepEqual(issues.map((i) => i.path), ["ui.components.filter.position", "ui.components.legend"]);
  assert.ok(validateProject({ ...sample, ui: { components: { filter: { width: 900 } } } }).some((i) => i.severity === "error"));
});

test("a manifest default the viewer doesn't have is refused", () => {
  const bad = { ...template, uiComponents: [{ id: "filter", label: "Filters", positions: ["left"], default: { position: "top" } }] };
  assert.ok(validateTemplate(bad).some((i) => i.path === "uiComponents.filter"));
});

test("editing a project keeps its ui block", () => {
  const edited = fromContract(sample);
  assert.deepEqual(toContract({ ...edited, title: "Renamed" }, sample).ui, sample.ui);
});
