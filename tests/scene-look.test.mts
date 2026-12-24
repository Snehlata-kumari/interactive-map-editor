import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { ContractProject } from "../contract/schema.ts";
import { validateProject } from "../contract/validate.ts";
import { fromContract, isContractProject, toContract, toPreviewContract } from "../lib/contract-adapter.ts";
import { fillLooks, lookId, lookOf, LOOKS, withLook, withPreset } from "../lib/scene-look.ts";
import { filmOf, withFilm } from "../lib/scene-films.ts";
import type { Project } from "../lib/types.ts";

const blinking = { hotspotStyle: "outline", hotspotColor: "#F59E0B", hotspotBlink: true, showLabels: true, labelStyle: "callout" } as const;
const file = (): ContractProject => ({
  name: "P", rootScene: "s",
  scenes: [{ id: "s", title: "S", image: "/s.webp", size: [10, 10], ...blinking, markerFilter: false, hotspots: [{ id: "a", label: "A", points: [[0, 0], [9, 0], [9, 9]] }] }],
});
const own = (over: Partial<Project> = {}): Project => ({
  title: "Own", startScene: "s", categories: [{ id: "sold", label: "Sold", color: "#ef4444" }],
  scenes: [{ id: "s", title: "S", image: "/s.webp", width: 10, height: 10, shapes: [{ id: "a", label: "A", kind: "polygon", points: [[0, 0], [9, 0], [9, 9]], category: "sold" }] }],
  ...over,
});
const errors = (p: ContractProject) => validateProject(p).filter((i) => i.severity === "error");

test("a file's look comes in, is changed and cleared, and stays otherwise", () => {
  const p = fromContract(file());
  assert.equal(lookId(lookOf(p, p.scenes[0])), "cards");
  assert.deepEqual(toContract(p, file()), file());
  const out = toContract(withLook(p, "s", { hotspotBlink: undefined, hotspotRings: true }), file()).scenes[0];
  assert.ok(!("hotspotBlink" in out) && out.hotspotRings === true && out.hotspotColor === "#F59E0B");
});

test("a project saved before looks loses none, and gets them back on opening", () => {
  const p = fromContract(file());
  const old: Project = { ...p, scenes: p.scenes.map((s) => ({ ...s, look: undefined })) };
  assert.deepEqual(toContract(old, file()), file());
  assert.deepEqual(fillLooks(old, file()).scenes[0].look, p.scenes[0].look);
});

test("every ready look previews without errors and is recognised", () => {
  for (const l of LOOKS) {
    const p = withLook(own(), "s", withPreset({}, l.id));
    assert.equal(lookId(p.scenes[0].look!), l.id);
    const out = toPreviewContract(p);
    assert.deepEqual(errors(out), [], l.id);
    for (const [k, v] of Object.entries(l.look)) assert.deepEqual(out.scenes[0][k as "fit"], v, `${l.id}.${k}`);
  }
});

test("the editor's Plot look and layout carry over to the preview", () => {
  const out = toPreviewContract(own({ style: { fillOpacity: 0, hoverFillOpacity: 0.5, strokeWidth: 0, label: "always" }, ui: { preset: "sidebar-right" } }));
  assert.deepEqual(out.scenes[0].hotspotOpacity, { rest: 0, lit: 0.5, stroke: 0 });
  assert.equal(out.scenes[0].showLabels, true);
  assert.deepEqual(out.ui, { preset: "sidebar-right" });
  assert.ok(!("hotspotOpacity" in toPreviewContract(own()).scenes[0]));
});

test("filters can be switched off, and groups of pins pulse or not", () => {
  const p = own();
  const off = toPreviewContract({ ...p, scenes: [{ ...p.scenes[0], filters: { categories: [], search: false } }] });
  assert.deepEqual(off.scenes[0].filters, { categories: [], search: false });
  const still = toPreviewContract({ ...p, categories: [...p.categories, { id: "marker:gym", label: "Gym", color: "#111111", pinPulse: false }] });
  assert.equal(still.markerCategories!.gym.pulse, false);
  assert.equal(fromContract(still).categories.find((c) => c.id === "marker:gym")!.pinPulse, false);
});

test("the POC projects in this repo go through unchanged", () => {
  const dir = new URL("../data/projects/", import.meta.url);
  for (const d of readdirSync(dir).filter((n) => n.startsWith("poc-") && !n.includes("verdes"))) {
    const json: unknown = JSON.parse(readFileSync(new URL(`${d}/project.json`, dir), "utf8"));
    if (isContractProject(json)) assert.deepEqual(toContract(fromContract(json), json).scenes, json.scenes, d);
  }
});

test("day and night clips reach the preview, day first, and go when removed", () => {
  const drone = { id: "drone", label: "Drone View", video: "/d.mp4", icon: "drone" as const };
  let films = withFilm([drone], "night", { video: "/n.mp4", poster: "/n.jpg" });
  films = withFilm(films, "day", { video: "/day.mp4", poster: "/day.jpg" });
  assert.deepEqual(films.map((f) => f.id), ["day", "night", "drone"]);
  assert.equal(filmOf(withFilm(films, "night", { video: "/n2.mp4" }), "night")!.video, "/n2.mp4");
  const p = own();
  const out = toPreviewContract({ ...p, scenes: [{ ...p.scenes[0], films }] });
  assert.deepEqual(out.scenes[0].films, films);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(withFilm(withFilm(films, "day", undefined), "night", undefined), [drone]);
});

test("a file's clips stay when the editor doesn't know them, and go when emptied", () => {
  const f = file();
  f.scenes[0].films = [{ id: "night", label: "Night View", video: "/n.mp4", icon: "night" }];
  const p = fromContract(f);
  assert.deepEqual(toContract(p, f), f);
  const old: Project = { ...p, scenes: p.scenes.map((s) => ({ ...s, films: undefined })) };
  assert.deepEqual(toContract(old, f), f);
  assert.deepEqual(fillLooks(old, f).scenes[0].films, f.scenes[0].films);
  assert.ok(!("films" in toContract({ ...p, scenes: [{ ...p.scenes[0], films: [] }] }, f).scenes[0]));
});
