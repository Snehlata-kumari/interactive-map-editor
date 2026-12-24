import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { ContractProject } from "../contract/schema.ts";
import { validateProject } from "../contract/validate.ts";
import { fromContract, isContractProject, toContract, toPreviewContract } from "../lib/contract-adapter.ts";
import { fillLooks, lookId, lookOf, LOOKS, withLook, withPreset } from "../lib/scene-look.ts";
import { filmOf, withFilm } from "../lib/scene-films.ts";
import { sidesAfter, withSides } from "../lib/scene-sides.ts";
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

const blank = (id: string) => ({ id, title: id, image: `/${id}.webp`, width: 10, height: 10, shapes: [] });

test("sides are listed on every one, and follow a rename, a removal and a new group", () => {
  const p = own({ startScene: "a", scenes: ["a", "b", "c"].map(blank) });
  const pair = [{ label: "Front View", scene: "a" }, { label: "Back View", scene: "b" }];
  const joined = withSides(p, "a", pair);
  assert.deepEqual(joined.scenes.map((s) => s.angles), [pair, pair, undefined]);
  const out = toPreviewContract(joined);
  assert.deepEqual(out.scenes.map((s) => s.angles), [pair, pair, undefined]);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(sidesAfter(joined.scenes[0], "b", "rear").angles![1], { label: "Back View", scene: "rear" });
  assert.deepEqual(sidesAfter(joined.scenes[0], "b").angles, []);
  assert.deepEqual(withSides(joined, "a", []).scenes.map((s) => s.angles), [[], [], undefined]);
  const moved = withSides(joined, "c", [{ label: "Front View", scene: "c" }, { label: "Back View", scene: "b" }]);
  assert.deepEqual(moved.scenes[0].angles, []);
  assert.equal(moved.scenes[1].angles![0].scene, "c");
});

test("one place's label style and photo card reach the preview and can be cleared", () => {
  const p = own();
  const pin = { id: "p", label: "P", kind: "pin" as const, points: [[5, 5]] as [number, number][], labelStyle: "card" as const, callout: { subtitle: "3 towers" } };
  const shapes = [{ ...p.scenes[0].shapes[0], labelStyle: "callout" as const }, { ...pin, link: "t" }, { ...pin, id: "q" }, { ...pin, id: "r", labelStyle: "badge" as const }];
  const out = toPreviewContract({ ...p, scenes: [{ ...p.scenes[0], shapes }, blank("t")] });
  assert.equal(out.scenes[0].hotspots![0].labelStyle, "callout");
  const [card, linkless, badge] = out.scenes[0].markers!;
  assert.deepEqual(card.callout, { image: "/t.webp", subtitle: "3 towers" });
  assert.ok(!linkless.callout && badge.style === "badge" && !badge.callout);
  assert.deepEqual(errors(out), []);
  const back = fromContract(out);
  assert.deepEqual(toContract(back, out), out);
  const cleared = toContract({ ...back, scenes: back.scenes.map((s) => ({ ...s, shapes: s.shapes.map((x) => ({ ...x, labelStyle: "default" as const })) })) }, out).scenes[0];
  assert.ok(!cleared.markers![0].callout && !cleared.markers![2].style && !cleared.hotspots![0].labelStyle);
  const old = { ...back, scenes: back.scenes.map((s) => ({ ...s, shapes: s.shapes.map((x) => ({ ...x, labelStyle: undefined, callout: undefined })) })) };
  assert.deepEqual(toContract(old, out), out);
});
