import assert from "node:assert/strict";
import { test } from "node:test";
import type { ContractProject } from "../contract/schema.ts";
import { validateProject } from "../contract/validate.ts";
import { newGroup } from "../lib/amenities.ts";
import { fromContract, toContract, toPreviewContract } from "../lib/contract-adapter.ts";
import { planLandmarks, readColour, readDistance, readIcon, readTime, recolour } from "../lib/landmark-sheet.ts";
import { projectSlug } from "../lib/ids.ts";
import { attachAll, isRoute, newRoute } from "../lib/routes.ts";
import type { Project, Scene, Shape } from "../lib/types.ts";

const base = (): ContractProject => ({
  schemaVersion: "1.5.0", name: "P", rootScene: "city",
  categories: {
    type: { label: "Type", options: [{ value: "1br", label: "1 Bedroom", color: "#111111" }] },
    status: { label: "Status", options: [{ value: "available", label: "Available", color: "#22c55e" }, { value: "sold", label: "Sold", color: "#ef4444" }] },
  },
  markerCategories: { retail: { label: "Shopping", color: "#d97706", landmark: true, icon: "/i/shop.svg" } },
  scenes: [{
    id: "city", title: "City", image: "/c.webp", size: [1000, 500], colorBy: "type", filters: { categories: ["type", "status"] },
    hotspots: [{ id: "tower", label: "Tower", points: [[0, 0], [10, 0], [10, 10]], categories: { type: "1br", status: "sold" } }],
    markers: [{ id: "home", label: "Home", point: [20, 20] }, { id: "mall", label: "Mall", point: [80, 80], category: "retail" }],
    routes: [{ id: "r1", from: "home", to: "mall", via: [[50, 40]], mode: "drive", distance: 7.8, minutes: 12 }],
  }],
});
const errors = (p: ContractProject) => validateProject(p).filter((i) => i.severity === "error");
const city = (p: Project) => p.scenes[0];
const edit = (p: Project, fn: (s: Scene) => Shape[]): Project => attachAll({ ...p, scenes: p.scenes.map((s) => ({ ...s, shapes: fn(s) })) }, p);
const route = (p: Project) => city(p).shapes.find(isRoute);

test("a route is a line between two places, and unchanged in is unchanged out", () => {
  const p = fromContract(base());
  assert.deepEqual(route(p)!.points, [[20, 20], [50, 40], [80, 80]]);
  assert.equal(route(p)!.label, "Home → Mall");
  assert.deepEqual(toContract(p, base()), base());
});

test("a route follows a moved place, a renamed one, a swap, and goes with a deleted one", () => {
  const p = fromContract(base());
  const moved = edit(p, (s) => s.shapes.map((x) => (x.id === "mall" ? { ...x, points: [[70, 60]] } : x)));
  assert.deepEqual(route(moved)!.points, [[20, 20], [50, 40], [70, 60]]);
  const renamed = edit(p, (s) => s.shapes.map((x) => (x.id === "mall" ? { ...x, id: "city-walk" } : x)));
  assert.equal(route(renamed)!.route.to, "city-walk");
  assert.equal(toContract(renamed, base()).scenes[0].routes![0].to, "city-walk");
  const swapped = edit(p, (s) => s.shapes.map((x) => (x.id === "mall" ? { ...x, id: "home" } : x.id === "home" ? { ...x, id: "mall" } : x)));
  assert.deepEqual([route(swapped)!.route.from, route(swapped)!.route.to], ["mall", "home"]);
  const gone = edit(p, (s) => s.shapes.filter((x) => x.id !== "home"));
  assert.equal(route(gone), undefined);
  assert.deepEqual(errors(toContract(gone, base())), []);
});

test("new amenity groups, looks and removals reach the project file", () => {
  let p = fromContract(base());
  assert.equal(p.categories.find((c) => c.id === "marker:retail")!.pinStyle, "glyph");
  const gym = newGroup(p, "Gym & Spa", { color: "#7c3aed", icon: "builtin:gym", pinStyle: "badge", pinSize: 40 });
  p = { ...p, categories: [...p.categories.filter((c) => c.id !== "marker:retail"), gym] };
  p = edit(p, (s) => [...s.shapes.map((x) => (x.category === "marker:retail" ? { ...x, category: undefined } : x)), { id: "gym-1", label: "Gym", kind: "pin", points: [[5, 5]], category: gym.id }]);
  const out = toContract(p, base());
  assert.deepEqual(out.markerCategories, { "gym-spa": { label: "Gym & Spa", color: "#7c3aed", icon: "builtin:gym", style: "badge", size: 40 } });
  assert.equal(out.scenes[0].markers!.find((m) => m.id === "gym-1")!.category, "gym-spa");
  assert.equal(out.scenes[0].markers!.find((m) => m.id === "mall")!.category, undefined);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(toContract(fromContract(out), out), out);
});

test("a changed look keeps the rest of the group; generated pin types become groups", () => {
  const p = fromContract(base());
  const recoloured = { ...p, categories: p.categories.map((c) => (c.id === "marker:retail" ? { ...c, color: "#ff00aa" } : c)) };
  assert.deepEqual(toContract(recoloured, base()).markerCategories!.retail, { label: "Shopping", color: "#ff00aa", landmark: true, icon: "/i/shop.svg" });
  const generated = edit({ ...p, categories: [...p.categories, { id: "park", label: "Park", color: "#00aa00", icon: "/i/park.png" }] }, (s) => [...s.shapes, { id: "k", label: "K", kind: "pin", points: [[1, 1]], category: "park" }]);
  const out = toContract(generated, base());
  assert.deepEqual(out.markerCategories!.park, { label: "Park", color: "#00aa00", icon: "/i/park.png" });
  assert.equal(out.scenes[0].markers!.at(-1)!.category, "park");
  assert.equal((out.editor as { categories?: unknown }).categories, undefined);
});

test("every filter's colours can change, not only the one outlines use", () => {
  const p = recolour(recolour(fromContract(base()), "status", "sold", "#123456"), "type", "1br", "#abcdef");
  const out = toContract(p, base());
  assert.equal(out.categories!.status.options[1].color, "#123456");
  assert.equal(out.categories!.type.options[0].color, "#abcdef");
  assert.equal(out.categories!.status.options[0].color, "#22c55e");
});

test("route settings are saved, and an editor project's routes reach the preview", () => {
  const p = { ...fromContract(base()), routes: { showDistance: false, color: "#00aa00" } };
  assert.deepEqual(toContract(p, base()).routes, { showDistance: false, color: "#00aa00" });
  const own: Project = { title: "Own", startScene: "s", categories: [], scenes: [{ id: "s", title: "S", image: "/s.png", width: 10, height: 10, shapes: [{ id: "a", label: "A", kind: "pin", points: [[1, 1]] }, { id: "b", label: "B", kind: "pin", points: [[9, 9]] }] }] };
  own.scenes[0].shapes.push(newRoute(own.scenes[0], own.scenes[0].shapes[0], own.scenes[0].shapes[1], { minutes: 5 }));
  assert.deepEqual(toPreviewContract(own).scenes[0].routes, [{ id: "a-to-b", from: "a", to: "b", minutes: 5 }]);
  assert.deepEqual(errors(toPreviewContract(own)), []);
});

test("cells: colours, distances, times and icons as people write them", () => {
  assert.deepEqual(["#f0a", "FF00AA", "Blue", "nope"].map(readColour), ["#ff00aa", "#ff00aa", "#2563eb", undefined]);
  assert.deepEqual(["7.8", "7,8 km", "450 m", "5 mi", "far"].map(readDistance), [7.8, 7.8, 0.45, 8.047, undefined]);
  assert.deepEqual(["12", "12 min", "1 h 15 min", "1:15", "2 h", "", "soon"].map(readTime), [12, 12, 75, 75, 120, undefined, undefined]);
  assert.deepEqual(["Café", "gym", "/i/a.svg", "spaceship"].map(readIcon), ["builtin:cafe", "builtin:gym", "/i/a.svg", undefined]);
});

const LANDMARKS = { name: "Landmarks", headers: ["Landmark", "Group", "X %", "Y %", "From", "Travel", "Distance (km)", "Time (min)", "Route colour"] };
test("a landmark sheet adds and updates places and their routes", () => {
  const p = fromContract(base());
  const plan = planLandmarks(p, "city", [
    { name: "Units", headers: ["Unit ID", "Status"], rows: [["1", "Sold"]] },
    { ...LANDMARKS, rows: [
      ["Metro", "Transport", "40", "30", "Home", "Walk", "450 m", "6", "green"],
      ["Mall", "", "", "", "Home", "Car", "8", "", ""],
      ["School", "Schools", "", "", "", "", "", "", ""],
      ["Metro", "", "", "", "Mall", "Car", "3", "7 min", ""],
      ["Harbour", "", "200", "10", "Nowhere", "Car", "x", "5", ""],
    ] },
    { name: "Colours", headers: ["Filter", "Option", "Colour", "Icon", "Style", "Size"], rows: [["Status", "Sold", "#123456"], ["Amenities", "Transport", "navy", "Metro", "Dot", "20"], ["Status", "Gone", "red"]] },
  ]);
  assert.deepEqual([plan.added, plan.updated, plan.toPlace, plan.routes, plan.colours], [["Metro", "School", "Harbour"], [], ["School", "Harbour"], 3, 2]);
  assert.equal(plan.problems.length, 4, plan.problems.join("\n"));
  const out = toContract(plan.project, base());
  assert.deepEqual(errors(out), []);
  assert.deepEqual(out.markerCategories!.transport, { label: "Transport", color: "#1e3a8a", icon: "builtin:metro", style: "dot", size: 20 });
  assert.equal(out.categories!.status.options[1].color, "#123456");
  const routes = out.scenes[0].routes!;
  assert.deepEqual(routes[0], { id: "r1", from: "home", to: "mall", via: [[50, 40]], mode: "drive", distance: 8, minutes: 12 });
  assert.deepEqual(routes[1], { id: "home-to-metro", from: "home", to: "metro", mode: "walk", distance: 0.45, minutes: 6, color: "#16a34a" });
  // The same sheet again changes nothing.
  const again = planLandmarks(plan.project, "city", [{ ...LANDMARKS, rows: [["Metro", "Transport", "40", "30", "Home", "Walk", "450 m", "6", "green"]] }]);
  assert.equal(again.project, plan.project);
});

test("project names keep their letters without accents", () => {
  assert.equal(projectSlug("Façade Vidéo"), "facade-video");
});

test("a pin's and an outline's own colour reach the POC site, and go when cleared", () => {
  const p = edit(fromContract(base()), (s) => s.shapes.map((x) => (x.id === "mall" || x.id === "tower" ? { ...x, color: "#12ab9f" } : x)));
  const out = toContract(p, base());
  assert.equal(out.scenes[0].markers![1].color, "#12ab9f");
  assert.equal(out.scenes[0].hotspots![0].color, "#12ab9f");
  assert.equal(out.editor, undefined);
  assert.deepEqual(errors(out), []);
  assert.deepEqual(toContract(fromContract(out), out), out);
  assert.deepEqual(toContract(edit(fromContract(out), (s) => s.shapes.map((x) => ({ ...x, color: undefined }))), out), base());
  // Saved by an older editor, which kept the colour to itself.
  const old = { ...base(), editor: { scenes: { city: { shapes: { "pin:mall": { color: "#12ab9f" } } } } } };
  assert.equal(toContract(fromContract(old), old).scenes[0].markers![1].color, "#12ab9f");
});

test("a preview has filters for its categories and a bar for its pins", () => {
  const own: Project = {
    title: "Own", startScene: "s",
    categories: [{ id: "sold", label: "Sold", color: "#ef4444" }, { id: "marker:gym", label: "Gym", color: "#7c3aed" }],
    scenes: [{ id: "s", title: "S", image: "/s.webp", width: 10, height: 10, shapes: [
      { id: "a", label: "A", kind: "polygon", points: [[0, 0], [9, 0], [9, 9]], category: "sold" },
      { id: "g", label: "G", kind: "pin", points: [[5, 5]], category: "marker:gym" },
    ] }],
  };
  const [s] = toPreviewContract(own).scenes;
  assert.deepEqual(s.filters, { categories: ["category"], search: true });
  assert.equal(s.markerFilter, true);
  assert.deepEqual(errors(toPreviewContract(own)), []);
  assert.equal(toPreviewContract({ ...own, scenes: [{ ...own.scenes[0], look: { markerFilter: false } }] }).scenes[0].markerFilter, false);
});

test("the show / hide bar can be switched on for a file's scene", () => {
  const p = fromContract(base());
  const out = toContract({ ...p, scenes: [{ ...p.scenes[0], look: { markerFilter: true } }] }, base());
  assert.equal(out.scenes[0].markerFilter, true);
  assert.deepEqual(errors(out), []);
});
