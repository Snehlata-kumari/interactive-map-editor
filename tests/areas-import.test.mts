import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type RawSheet, importAreas, isAreasWorkbook } from "../lib/areas-import.ts";
import { poly, project, scene } from "./helpers.mts";

const sheet = (name: string, headers: string[], rows: string[][]): RawSheet => ({ name, headers, rows });

/** The shape of data/new-project-data.xlsx, small. */
const columns = sheet("Columns", ["Column", "Use", "Label (EN)", "Unit (EN)"], [
  ["Status", "filter", "Status", ""],
  ["Zone type", "filter", "Zone type", ""],
  ["Area", "range", "Area", "m²"],
  ["Price from", "range", "Price from", "AED"],
  ["Plot", "card", "Plot", ""],
]);
const options = sheet("Options", ["Column", "Value", "Label (EN)", "Colour"], [
  ["Status", "Available", "Available", "#70C50F"],
  ["Status", "Sold", "Sold", "#E75454"],
  ["Zone type", "Residential", "Residential", "#AA6CA4"],
]);
const areas = (rows: string[][]) =>
  sheet("Areas", ["Scene", "Area ID", "Name", "Name (AR)", "Status", "Zone type", "Area", "Price from", "Plot", "Description", "Image", "Opens", "Button", "Enquire URL", "Tag"], rows);
const row = (o: Record<string, string>) => ["Scene", "Area ID", "Name", "Name (AR)", "Status", "Zone type", "Area", "Price from", "Plot", "Description", "Image", "Opens", "Button", "Enquire URL", "Tag"].map((h) => o[h] ?? "");

const base = () => project([scene("masterplan", [poly("A-001"), poly("A-002", 30, 10)]), scene("zone-1", [poly("A-001")])], { startScene: "masterplan" });

describe("isAreasWorkbook", () => {
  it("needs an Areas sheet with Scene and Area ID", () => {
    assert.equal(isAreasWorkbook([areas([])]), true);
    assert.equal(isAreasWorkbook([sheet("areas", ["scene", "AREA ID"], [])]), true);
    assert.equal(isAreasWorkbook([sheet("Areas", ["Name"], [])]), false);
    assert.equal(isAreasWorkbook([sheet("Units", ["Scene", "Area ID"], [])]), false);
  });
});

describe("importAreas: areas", () => {
  const sheets = [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "Zone 1", Status: "Available", "Zone type": "Residential", Area: "185000", "Price from": "2450000", Plot: "MT01", Description: "Waterfront", Image: "/x.webp", Opens: "zone-1", Button: "Explore", "Enquire URL": "https://example.com", Tag: "Phase 1" })]), columns, options];

  it("fills the shape's own fields", () => {
    const shape = importAreas(base(), sheets).project.scenes[0].shapes[0];
    assert.equal(shape.label, "Zone 1");
    assert.equal(shape.description, "Waterfront");
    assert.equal(shape.image, "/x.webp");
    assert.equal(shape.url, "https://example.com");
    assert.equal(shape.link, "zone-1");
  });
  it("puts the other columns on the card with their units, numbers grouped, options by their label", () => {
    assert.deepEqual(importAreas(base(), sheets).project.scenes[0].shapes[0].info, {
      Tag: "Phase 1",
      Status: "Available",
      "Zone type": "Residential",
      Area: "185,000 m²",
      "Price from": "2,450,000 AED",
      Plot: "MT01",
    });
  });
  it("makes the first filter column that is filled the category, with its Options colour", () => {
    const r = importAreas(base(), sheets);
    assert.equal(r.project.scenes[0].shapes[0].category, "status-available");
    assert.deepEqual(r.project.categories, [{ id: "status-available", label: "Available", color: "#70C50F" }]);
    assert.equal(r.categoriesAdded, 1);
  });
  it("uses the next filter column when the first is empty on that row", () => {
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", "Zone type": "Residential" })]), columns, options]);
    assert.equal(r.project.scenes[0].shapes[0].category, "zone-type-residential");
  });
  it("reuses a category that exists instead of adding it again", () => {
    const existing = { ...base(), categories: [{ id: "status-available", label: "Free", color: "#111111" }] };
    const r = importAreas(existing, sheets);
    assert.equal(r.categoriesAdded, 0);
    assert.equal(r.project.categories.length, 1);
    assert.equal(r.project.categories[0].label, "Free");
  });
  it("counts each updated area once, even when two rows name it", () => {
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "One" }), row({ Scene: "masterplan", "Area ID": "A-001", Plot: "P1" })]), columns, options]);
    assert.equal(r.areasUpdated, 1);
    assert.equal(r.project.scenes[0].shapes[0].label, "One");
    assert.equal(r.project.scenes[0].shapes[0].info?.Plot, "P1");
  });
  it("the same Area ID on two scenes are two different areas", () => {
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "Zone" }), row({ Scene: "zone-1", "Area ID": "A-001", Name: "Building" })])]);
    assert.deepEqual(r.project.scenes.map((s) => s.shapes[0].label), ["Zone", "Building"]);
  });
  it("changes only what is filled and keeps the rest of the shape", () => {
    const p = project([scene("masterplan", [poly("A-001", 10, 10, 10, { label: "Old", description: "Keep me", info: { Floors: "8" }, color: "#123456" })])]);
    const s = importAreas(p, [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "New" })])]).project.scenes[0].shapes[0];
    assert.equal(s.label, "New");
    assert.equal(s.description, "Keep me");
    assert.deepEqual(s.info, { Floors: "8" });
    assert.equal(s.color, "#123456");
  });
  it("does not change the project it was given", () => {
    const p = base();
    const before = JSON.stringify(p);
    importAreas(p, sheets);
    assert.equal(JSON.stringify(p), before);
  });
  it("is the same on a second import", () => {
    const once = importAreas(base(), sheets).project;
    assert.deepEqual(importAreas(once, sheets).project, once);
  });
});

describe("importAreas: rows it cannot place", () => {
  it("says which scene or area is missing and changes nothing for that row", () => {
    const r = importAreas(base(), [areas([row({ Scene: "nowhere", "Area ID": "A-001", Name: "x" }), row({ Scene: "masterplan", "Area ID": "A-999", Name: "y" })])]);
    assert.equal(r.areasUpdated, 0);
    assert.match(r.problems[0], /Areas row 2: no scene “nowhere”/);
    assert.match(r.problems[1], /Areas row 3: no area “A-999” on “masterplan”/);
  });
  it("skips an Opens that is not a scene but keeps the rest of the row", () => {
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "Zone", Opens: "ghost" })])]);
    assert.equal(r.project.scenes[0].shapes[0].label, "Zone");
    assert.equal(r.project.scenes[0].shapes[0].link, undefined);
    assert.match(r.problems[0], /Opens “ghost” is not a scene/);
  });
  it("reports a filter value that is not in Options and does not make a category from it", () => {
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", Status: "Booked" })]), columns, options]);
    assert.match(r.problems[0], /Status “Booked” is not one of its Options/);
    assert.equal(r.project.scenes[0].shapes[0].category, undefined);
    assert.equal(r.project.scenes[0].shapes[0].info?.Status, "Booked");
  });
  it("reports a colour that is not a colour and uses grey", () => {
    const bad = sheet("Options", ["Column", "Value", "Label (EN)", "Colour"], [["Status", "Available", "Available", "green"]]);
    const r = importAreas(base(), [areas([row({ Scene: "masterplan", "Area ID": "A-001", Status: "Available" })]), columns, bad]);
    assert.match(r.problems[0], /“green” is not a colour/);
    assert.equal(r.project.categories[0].color, "#64748b");
  });
  it("says there is nothing to do without an Areas sheet", () => assert.match(importAreas(base(), [sheet("Units", ["A"], [])]).problems[0], /No “Areas” sheet/));
  it("refuses a contract project", () => {
    const p = { ...base(), contract: { template: { id: "t", version: "1" } } } as never;
    assert.match(importAreas(p, [areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "x" })])]).problems[0], /contract/);
  });
});

describe("importAreas: scenes", () => {
  const scenes = (rows: string[][]) => sheet("Scenes", ["Scene", "Rename to", "Title", "Title (AR)"], rows);
  const withRename = [scenes([["masterplan", "Master Plan!", "The Masterplan", ""], ["zone-1", "", "Zone One", ""]]), areas([row({ Scene: "master-plan", "Area ID": "A-001", Name: "Zone 1", Opens: "master-plan" })])];

  it("renames to a clean URL name, sets titles, and follows links and the start scene", () => {
    const p = project([scene("masterplan", [poly("A-001", 10, 10, 10, { link: "zone-1" })]), scene("zone-1", [poly("B-1", 10, 10, 10, { link: "masterplan" })])], { startScene: "masterplan" });
    const r = importAreas(p, [scenes([["masterplan", "Master Plan!", "The Masterplan", ""], ["zone-1", "", "Zone One", ""]]), areas([])]);
    assert.deepEqual(r.renamed, { masterplan: "master-plan" });
    assert.equal(r.project.startScene, "master-plan");
    assert.deepEqual(r.project.scenes.map((s) => [s.id, s.title]), [["master-plan", "The Masterplan"], ["zone-1", "Zone One"]]);
    assert.equal(r.project.scenes[1].shapes[0].link, "master-plan");
    assert.equal(r.scenesRenamed, 1);
    assert.equal(r.titlesChanged, 2);
  });
  it("finds areas by the new scene name", () => {
    const r = importAreas(base(), withRename);
    assert.equal(r.project.scenes[0].id, "master-plan");
    assert.equal(r.project.scenes[0].shapes[0].label, "Zone 1");
    assert.equal(r.project.scenes[0].shapes[0].link, "master-plan");
  });
  it("finds areas by the old scene name too", () => {
    const r = importAreas(base(), [withRename[0], areas([row({ Scene: "masterplan", "Area ID": "A-001", Name: "Old name" })])]);
    assert.equal(r.project.scenes[0].shapes[0].label, "Old name");
  });
  it("is the same when imported a second time (the scene is already renamed)", () => {
    const once = importAreas(base(), withRename);
    const twice = importAreas(once.project, withRename);
    assert.deepEqual(twice.project, once.project);
    assert.equal(twice.scenesRenamed, 0);
    assert.deepEqual(twice.problems, []);
  });
  it("will not rename onto a scene that exists, and says so", () => {
    const r = importAreas(base(), [scenes([["masterplan", "zone-1", "", ""]]), areas([])]);
    assert.equal(r.scenesRenamed, 0);
    assert.match(r.problems[0], /a scene called “zone-1” already exists/);
  });
  it("a chain of renames ends at the last name", () => {
    const r = importAreas(base(), [scenes([["masterplan", "a", "", ""], ["a", "b", "", ""]]), areas([])]);
    assert.deepEqual(r.project.scenes.map((s) => s.id), ["b", "zone-1"]);
    assert.equal(r.renamed.masterplan, "b");
  });
  it("names a scene that is not in the project", () => assert.match(importAreas(base(), [scenes([["ghost", "x", "", ""]]), areas([])]).problems[0], /Scenes row 2: no scene “ghost”/));
});

describe("importAreas: columns that go nowhere", () => {
  it("lists Arabic twins, Button text and columns Columns does not describe", () => {
    const wide = sheet("Areas", ["Scene", "Area ID", "Name", "Name (AR)", "Button", "Mystery"], []);
    const r = importAreas(base(), [wide, columns]);
    assert.deepEqual(r.notKept, ["Name (AR) (the editor holds one language)", "Mystery (not described in the Columns sheet)", "Button (the viewer uses its own button text)"]);
  });
});
