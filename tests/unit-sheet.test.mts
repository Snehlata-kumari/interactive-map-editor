/** A client's sheet and files onto a contract project's units, saved back. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ContractProject } from "../contract/schema.ts";
import { validateProject } from "../contract/validate.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";
import { childLevels } from "../lib/draft.ts";
import type { ContractTemplate } from "../lib/templates/manifest.ts";
import { applyFiles, matchFiles } from "../lib/unit-files.ts";
import { planSheet, suggestRoles } from "../lib/unit-sheet.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const points = [[0, 0], [10, 0], [10, 10]] as [number, number][];
const base: ContractProject = {
  schemaVersion: "1.2.0", name: "Test", rootScene: "face",
  categories: {
    status: { label: "Status", options: [{ value: "available", label: "Available", color: "#00aa00" }] },
    type: { label: "Type", options: [{ value: "type-3", label: "Type 3" }] },
  },
  values: { price: { label: "Price", prefix: "AED" } },
  scenes: [
    { id: "face", title: "Face", image: "/a.webp", size: [10, 10], colorBy: "status", filters: { categories: ["status"] }, hotspots: [{ id: "A-1", link: "plan", points, categories: { status: "available" } }] },
    { id: "plan", title: "Plan", image: "/b.webp", size: [10, 10], colorBy: "status", hotspots: [
      { id: "A-1", unitRef: "REF 1", points, categories: { status: "available", type: "type-3" }, values: { price: 1 }, info: { title: "One", media: [{ type: "image", src: "/old.webp", label: "Unit plan" }] } },
      { id: "A-2", points, categories: { status: "available" } },
    ] },
  ],
};
const headers = ["Unit", "Status", "Price", "View", "Notes", "Plan file"];
const rows = [["a-1", "On hold", "AED 2,500", "Sea", "Corner", "x.png"], ["A-2", "", "ask us", "Park", "", ""], ["A-9", "Available", "1", "Sea", "", ""]];
const roles = ["match", "category:status", "value:price", "new-filter", "row", "file"] as const;

test("filters, numbers, card text: saved into the contract, valid, on every outline of the unit", () => {
  const plan = planSheet(fromContract(base), headers, rows, [...roles]);
  assert.deepEqual([plan.changed, plan.unmatched, plan.added], [2, ["A-9"], [{ label: "Status", options: ["On hold"] }]]);
  assert.deepEqual(plan.problems, ["Row 3: Price “ask us” isn't a number"]);
  const out = toContract(plan.project, base);
  assert.deepEqual(validateProject(out).filter((i) => i.severity === "error"), []);
  const [face, floor] = out.scenes;
  assert.deepEqual(face.hotspots![0].categories, { status: "on-hold", view: "sea" });
  assert.equal(face.hotspots![0].info, undefined, "an outline that only leads to its floor gets no card");
  assert.deepEqual(floor.hotspots![0].values, { price: 2500 });
  assert.deepEqual(floor.hotspots![0].info!.rows, [{ label: "Notes", value: "Corner" }]);
  assert.equal(floor.hotspots![1].categories!.status, "available", "an empty cell changes nothing");
  assert.deepEqual(face.filters, { categories: ["status", "view"] });
  assert.deepEqual(toContract(fromContract(out), out), out);
});

test("files: by the sheet, by unit, by type; a new plan replaces the old", () => {
  const plan = planSheet(fromContract(base), headers, rows, [...roles]);
  const names = ["x.png", "REF-1.pdf", "Type 3.jpg", "brochure.pdf", "a-2 photo.jpg", "A-1.jpg"];
  const found = matchFiles(plan.project, names.map((name) => ({ name, path: name === "A-1.jpg" ? `files/project/${name}` : name })), plan.files);
  assert.deepEqual(found.matches.map((m) => [m.file, m.units, m.by, m.label]), [[0, ["A-1"], "sheet", "Unit plan"], [1, ["A-1"], "unit", "Cutsheet"], [2, ["A-1"], "type", "Photos"], [4, ["A-2"], "unit", "Photos"]]);
  assert.deepEqual(found.unmatched, ["brochure.pdf"]);
  const out = toContract(applyFiles(plan.project, found.matches, new Map(names.map((n, i) => [i, `/units/${n}`]))), base);
  assert.deepEqual(out.scenes[1].hotspots![0].info!.media!.map((m) => "src" in m && [m.src, m.label]), [["/units/x.png", "Unit plan"], ["/units/REF-1.pdf", "Cutsheet"], ["/units/Type 3.jpg", "Photos · 1"]]);
  assert.equal(out.scenes[0].hotspots![0].info, undefined);
});

test("an exact name wins over one it ends with", () => {
  const p = structuredClone(base);
  p.values = { area: { label: "Plot area" }, sellable: { label: "Sellable area" } };
  assert.deepEqual(suggestRoles(fromContract(p), ["Unit", "Sellable area", "Total area"], [["A-1", "10", ""], ["A-2", "", "20"]]), ["match", "value:sellable", "value:area"]);
  assert.deepEqual(suggestRoles(fromContract(p), ["Unit", "Plot area number"], [["A-1", "10"], ["A-2", "20"]]), ["match", "value:area"], "as the standard workbook words it");
});

test("two columns for one filter, on different rows", () => {
  const h = ["Unit", "Villa status", "Apartment status"];
  const r = [["A-1", "Sold", ""], ["A-2", "", "Available"]];
  const guess = suggestRoles(fromContract(base), h, r);
  assert.deepEqual(guess, ["match", "category:status", "category:status"]);
  assert.deepEqual(planSheet(fromContract(base), h, r, guess).project.scenes[1].shapes.map((s) => s.category), ["status:sold", "status:available"]);
  const both = [["A-1", "Sold", "Available"]];
  assert.deepEqual(suggestRoles(fromContract(base), h, both), ["match", "category:status", "skip"]);
  assert.deepEqual(planSheet(fromContract(base), h, both, guess).problems, ["Row 2: Villa status and Apartment status differ, “Sold” used"]);
});

test("the client's API is the source of truth for the units linked to it", () => {
  const p = structuredClone(base);
  p.dataSource = { units: { matchBy: "id", fields: { status: { from: "s" }, price: { from: "p" } } } };
  const plan = planSheet(fromContract(p), ["Unit", "Status", "Price", "Type"], [["A-1", "Gone", "77", "Type3"], ["A-2", "Sold", "88", "Type3"]], ["match", "category:status", "value:price", "category:type"]);
  assert.deepEqual(plan.fromApi, { units: 1, labels: ["Status", "Price"] });
  assert.deepEqual(plan.added, [{ label: "Status", options: ["Sold"] }], "a linked unit's word adds no option");
  const [a1, a2] = toContract(plan.project, p).scenes[1].hotspots!;
  assert.deepEqual([a1.categories!.status, a1.values], ["available", { price: 1 }]);
  assert.deepEqual([a2.categories, a2.values], [{ status: "sold", type: "type-3" }, { price: 88 }], "one the API doesn't have takes the sheet's");
  assert.deepEqual(toContract(plan.project, p).dataSource, p.dataSource);
});

test("a raw export: row numbers, underscores, 0 / 1, 2.0, Type1", () => {
  const h = ["S.No.", "MD_ID", "Facade_Type", "Corner_Units", "Allowed_Rooms"];
  const r = [["1.0", "A-1", "Type3", "0", "2.0"], ["2.0", "A-2", "Type3", "1", "2.0"], ["3.0", "A-7", "Type3", "1", "3.0"], ["4.0", "A-8", "Type3", "0", "3.0"]];
  const guess = suggestRoles(fromContract(base), h, r);
  assert.deepEqual(guess, ["skip", "match", "category:type", "new-filter", "new-filter"]);
  const plan = planSheet(fromContract(base), h, r, guess);
  assert.deepEqual(plan.created, [{ label: "Corner units", options: ["No", "Yes"] }, { label: "Allowed rooms", options: ["2"] }]);
  assert.deepEqual(plan.added, []);
  assert.deepEqual(toContract(plan.project, base).scenes[1].hotspots![1].categories, { status: "available", type: "type-3", "corner-units": "yes", "allowed-rooms": "2" });
});

test("the first guess", () => {
  assert.deepEqual(suggestRoles(fromContract(base), ["Unit", "Unit status", "Price", "Plan file"], rows.map((r) => [r[0], r[1], r[2], r[5]])), ["match", "category:status", "value:price", "file"]);
  const two = structuredClone(base);
  two.categories!.availability = { label: "Availability", options: [{ value: "limited", label: "Limited" }] };
  assert.deepEqual(suggestRoles(fromContract(two), ["Unit", "Availability"], [["A-1", "Available"], ["A-2", "available"]]), ["match", "category:status"], "by what the texts are, not only the name");
});

test("villas and apartment buildings are both inside a cluster", () => {
  const t = read("../templates/masterplan-villas/template.json") as ContractTemplate;
  assert.deepEqual(childLevels(t, "cluster").map((l) => l.type), ["villa", "building"]);
  assert.deepEqual(childLevels(t, "villa").map((l) => l.type), []);
  assert.deepEqual(childLevels(t, "building").map((l) => l.type), ["unit"]);
});
