import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { childLevels, emptyDraft, entityId, fieldIssue, slug } from "../lib/draft.ts";
import { applySheet, blankSheet, matchHeaders, sheetColumns } from "../lib/draft-import.ts";
import type { ContractTemplate } from "../lib/templates/manifest.ts";

// The real Orbit tower template: levels Island (optional) > Building > Floor > Unit.
const template = JSON.parse(readFileSync(new URL("../templates/orbit-tower/template.json", import.meta.url), "utf8")) as ContractTemplate;
const draft = () => emptyDraft(template, "draft-test", "2026-01-01T00:00:00.000Z");
const HEADERS = ["Building", "Floor", "Unit", "Unit type", "Status", "Total floor area", "Bedrooms", "Price"];
const labels = (d: { entities: { type: string; label: string }[] }, type: string) => d.entities.filter((e) => e.type === type).map((e) => e.label);

describe("ids and levels", () => {
  it("slug makes a plain lowercase id", () => assert.equal(slug("  Tower A — Phase 2! "), slug("Tower A Phase 2")));
  it("entityId puts the level first, or the parent's id, and never repeats an id", () => {
    assert.equal(entityId("building", "Tower A", []), "building-tower-a");
    assert.equal(entityId("floor", "Floor 1", [], "building-tower-a"), "building-tower-a-floor-1");
    assert.equal(entityId("building", "Tower A", ["building-tower-a"]), "building-tower-a-2");
    assert.equal(entityId("building", "Tower A", ["building-tower-a", "building-tower-a-2"]), "building-tower-a-3");
  });
  it("childLevels: what can go under an item, skipping the optional level at the top", () => {
    assert.deepEqual(childLevels(template, undefined).map((l) => l.type), ["site", "building"]);
    assert.deepEqual(childLevels(template, "building").map((l) => l.type), ["floor"]);
    assert.deepEqual(childLevels(template, "unit"), []);
    assert.deepEqual(childLevels(template, "nonsense"), []);
  });
});

describe("fieldIssue", () => {
  const field = (id: string) => Object.values(template.fields).flat().find((f) => f.id === id)!;
  it("asks for required fields", () => assert.equal(fieldIssue(field("status"), ""), "Required"));
  it("allows an empty optional field", () => assert.equal(fieldIssue(field("price"), undefined), undefined));
  it("checks a category's choices", () => {
    assert.equal(fieldIssue(field("status"), "available"), undefined);
    assert.equal(fieldIssue(field("status"), "booked"), "Not one of the choices");
  });
  it("checks numbers and their minimum", () => {
    assert.equal(fieldIssue(field("area"), 120), undefined);
    assert.equal(fieldIssue(field("area"), 0), "At least 1");
    assert.equal(fieldIssue(field("area"), "abc"), "A number");
  });
});

describe("sheetColumns / blankSheet / matchHeaders", () => {
  it("has a column per level, then its fields, in order", () => {
    const headers = sheetColumns(template).map((c) => c.header);
    assert.deepEqual(headers.slice(0, 3), ["Island", "Building", "Floor"]);
    assert.equal(headers.includes("Unit"), true);
    assert.equal(headers.includes("Total floor area"), true);
  });
  it("a field named like another level gets its own level in front (a unit's Floor is 'Unit floor')", () => {
    const columns = sheetColumns(template);
    assert.deepEqual(columns.filter((c) => c.header === "Floor").map((c) => c.field?.id), [undefined]);
    assert.ok(columns.some((c) => c.header === "Unit floor" && c.field?.id === "floor"));
  });
  it("the blank sheet is that header row as csv", () => {
    const line = blankSheet(template);
    assert.equal(line.endsWith("\n"), true);
    assert.equal(line.trim().split(",").length, sheetColumns(template).length);
  });
  it("matches headers by name, level or field id, in any case and spacing, once each", () => {
    const m = matchHeaders(template, ["building", "  Total  FLOOR area ", "bedrooms", "Floor", "Floor", "nonsense"]);
    assert.equal(m[0]?.level, "building");
    assert.equal(m[1]?.field?.id, "area");
    assert.equal(m[2]?.field?.id, "bedrooms");
    assert.equal(m[3]?.field, undefined); // the first "Floor" is the level's name
    assert.equal(m[4]?.field?.id, "floor"); // the second is the unit's floor number
    assert.equal(m[5], undefined);
  });
});

describe("applySheet", () => {
  const rows = [
    ["Tower A", "Floor 1", "A-101", "2br", "available", "118", "2", "2,125,000"],
    ["Tower A", "Floor 1", "A-102", "suite", "Reserved", "46", "0", "830000"],
    ["Tower A", "Floor 2", "A-201", "1br", "sold", "70", "1", ""],
    ["Tower B", "Floor 1", "B-101", "villa", "available", "300", "4", ""],
  ];

  it("builds buildings, floors and units under each other", () => {
    const r = applySheet(template, draft(), HEADERS, rows);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(labels(r, "building"), ["Tower A", "Tower B"]);
    assert.deepEqual(labels(r, "floor"), ["Floor 1", "Floor 2", "Floor 1"]);
    assert.equal(labels(r, "unit").length, 4);
    assert.equal(r.added, 2 + 3 + 4);
    const a101 = r.entities.find((e) => e.label === "A-101")!;
    assert.equal(r.entities.find((e) => e.id === a101.parent)?.label, "Floor 1");
  });
  it("reads category values by their label or value, and numbers with thousands separators", () => {
    const r = applySheet(template, draft(), HEADERS, rows);
    const a102 = r.entities.find((e) => e.label === "A-102")!;
    assert.equal(a102.categories?.status, "reserved");
    assert.equal(a102.categories?.type, "suite");
    assert.equal(r.entities.find((e) => e.label === "A-101")!.values?.price, 2125000);
    assert.equal(r.entities.find((e) => e.label === "A-102")!.values?.price, 830000);
  });
  it("two floors with the same name under different buildings are different floors", () => {
    const r = applySheet(template, draft(), HEADERS, rows);
    const floors = r.entities.filter((e) => e.type === "floor");
    assert.equal(new Set(floors.map((f) => f.id)).size, 3);
    assert.equal(new Set(floors.map((f) => f.parent)).size, 2);
  });
  it("leaves empty cells alone", () => {
    const r = applySheet(template, draft(), HEADERS, rows);
    assert.equal(r.entities.find((e) => e.label === "A-201")!.values?.price, undefined);
  });
  it("reports a bad cell with its row and skips only that cell", () => {
    const r = applySheet(template, draft(), HEADERS, [["Tower A", "Floor 1", "A-101", "2br", "Booked", "0", "2", ""]]);
    assert.equal(r.problems.length, 2);
    assert.match(r.problems[0], /Row 2: Status “Booked” is not one of/);
    assert.match(r.problems[1], /Row 2: Total floor area “0”/);
    const unit = r.entities.find((e) => e.label === "A-101")!;
    assert.equal(unit.categories?.type, "2br");
    assert.equal(unit.categories?.status, undefined);
    assert.equal(unit.values?.bedrooms, 2);
  });
  it("updates an item with the same name in the same place and does not duplicate it", () => {
    const first = applySheet(template, draft(), HEADERS, rows);
    const again = applySheet(template, { ...draft(), entities: first.entities }, HEADERS, [["Tower A", "Floor 1", "A-101", "", "sold", "", "", ""]]);
    assert.equal(again.added, 0);
    assert.equal(again.updated, 1);
    assert.equal(again.entities.length, first.entities.length);
    const unit = again.entities.find((e) => e.label === "A-101")!;
    assert.equal(unit.categories?.status, "sold");
    assert.equal(unit.categories?.type, "2br"); // not wiped by the empty cell
    assert.equal(unit.values?.area, 118);
  });
  it("importing the same sheet twice changes nothing the second time", () => {
    const first = applySheet(template, draft(), HEADERS, rows);
    const second = applySheet(template, { ...draft(), entities: first.entities }, HEADERS, rows);
    assert.equal(second.added, 0);
    assert.equal(second.updated, 0);
    assert.deepEqual(second.entities, first.entities);
  });
  it("does not change the draft it was given", () => {
    const d = draft();
    applySheet(template, d, HEADERS, rows);
    assert.deepEqual(d.entities, []);
  });
  it("refuses a unit with no floor on its row", () => {
    const r = applySheet(template, draft(), ["Building", "Unit"], [["Tower A", "A-101"]]);
    assert.match(r.problems[0], /Row 2: a unit needs a floor column filled before it/);
    assert.equal(labels(r, "unit").length, 0);
  });
  it("lists columns it does not know, and stops when no column places the rows", () => {
    assert.deepEqual(applySheet(template, draft(), [...HEADERS, "Mystery"], []).ignored, ["Mystery"]);
    const none = applySheet(template, draft(), ["Status"], [["sold"]]);
    assert.match(none.problems[0], /No column names a/);
    assert.equal(none.added, 0);
  });
  it("skips an empty row", () => assert.equal(applySheet(template, draft(), HEADERS, [["", "", "", "", "", "", "", ""]]).added, 0));
});
