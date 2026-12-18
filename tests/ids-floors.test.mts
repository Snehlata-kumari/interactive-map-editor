import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { copyToFloor, differentShape, floorOf, unitParts } from "../lib/copy-floors.ts";
import { formatId, parseId, parseIdList, readingOrder } from "../lib/ids.ts";
import { poly, scene } from "./helpers.mts";

describe("formatId / parseId", () => {
  it("fills a plain and a padded placeholder", () => {
    assert.equal(formatId("Plot {n} (A)", 7), "Plot 7 (A)");
    assert.equal(formatId("MT01-V6-{n:3}", 7), "MT01-V6-007");
  });
  it("appends the number when there is no placeholder", () => assert.equal(formatId("A-", 12), "A-12"));
  it("does not cut a number that is longer than its padding", () => assert.equal(formatId("{n:2}", 123), "123"));
  it("reads the number back out", () => {
    assert.equal(parseId("MT01-V6-{n:3}", "MT01-V6-042"), 42);
    assert.equal(parseId("Plot {n} (A)", "Plot 9 (A)"), 9);
  });
  it("rejects ids that were not made from the pattern, and escapes the pattern's own characters", () => {
    assert.equal(parseId("MT01-V6-{n:3}", "MT02-V6-042"), null);
    assert.equal(parseId("A.{n}", "AB5"), null);
    assert.equal(parseId("A.{n}", "A.5"), 5);
  });
  it("splits a pasted list by lines, commas and tabs", () => assert.deepEqual(parseIdList("A-1, A-2\nA-3\t A-4 ,,\n"), ["A-1", "A-2", "A-3", "A-4"]));
});

describe("readingOrder", () => {
  // Two rows of two, each a little uneven (b sits 1 lower than a, d 1 higher than c).
  const a = poly("a", 10, 10), b = poly("b", 40, 11), c = poly("c", 10, 40), d = poly("d", 40, 39);
  const ids = (order: Parameters<typeof readingOrder>[1]) => readingOrder([d, b, c, a], order).map((s) => s.id).join("");
  it("rows: top to bottom, left to right (a slightly uneven row is still one row)", () => assert.equal(ids("rows"), "abcd"));
  it("rows right to left", () => assert.equal(ids("rows-rtl"), "badc"));
  it("columns: left to right, top to bottom", () => assert.equal(ids("columns"), "acbd"));
  it("columns bottom to top", () => assert.equal(ids("columns-btt"), "cadb"));
  it("'created' keeps the order given, as a copy", () => {
    const input = [d, b];
    const out = readingOrder(input, "created");
    assert.deepEqual(out.map((s) => s.id), ["d", "b"]);
    assert.notEqual(out, input);
  });
});

describe("floorOf / unitParts", () => {
  it("finds the floor in a title or an id", () => {
    assert.equal(floorOf({ id: "x", title: "Floor 5 · Penthouses" }), 5);
    assert.equal(floorOf({ id: "tower-b-f12", title: "Tower B" }), 12);
    assert.equal(floorOf({ id: "x", title: "Level 03" }), 3);
    assert.equal(floorOf({ id: "x", title: "Podium" }), null);
  });
  it("splits a unit id that carries its floor", () => {
    assert.deepEqual(unitParts("mis-1101", 11), { prefix: "mis-", unit: "01", suffix: "" });
    assert.deepEqual(unitParts("A-0501b", 5), { prefix: "A-", unit: "01", suffix: "b" });
  });
  it("is null when the id does not start with the floor, or there is no floor", () => {
    assert.equal(unitParts("mis-1101", 12), null);
    assert.equal(unitParts("mis-1101", null), null);
    assert.equal(unitParts("lobby", 1), null);
  });
  it("differentShape compares the image proportions", () => {
    assert.equal(differentShape(scene("a", [], { width: 1000, height: 500 }), scene("b", [], { width: 2000, height: 1002 })), false);
    assert.equal(differentShape(scene("a", [], { width: 1000, height: 500 }), scene("b", [], { width: 1000, height: 800 })), true);
  });
});

describe("copyToFloor", () => {
  const source = [poly("mis-101", 10, 10, 10, { category: "avail", color: "#0f0" }), poly("mis-102", 30, 10)];
  it("adds the units the floor lacks, renumbered for that floor, with category and look but no details", () => {
    const withDetails = [{ ...source[0], description: "Corner unit", info: { Area: "90" } }, source[1]];
    const r = copyToFloor(withDetails, 1, scene("f2"), 2);
    assert.deepEqual(r.added, ["mis-201", "mis-202"]);
    const copy = r.scene.shapes[0];
    assert.equal(copy.category, "avail");
    assert.equal(copy.color, "#0f0");
    assert.equal(copy.description, undefined);
    assert.equal(copy.info, undefined);
  });
  it("copies the points, not a reference to them", () => {
    const r = copyToFloor(source, 1, scene("f2"), 2);
    r.scene.shapes[0].points[0][0] = 99;
    assert.equal(source[0].points[0][0], 10);
  });
  it("only moves the outline of a unit the floor already has, keeping its details", () => {
    const target = scene("f2", [poly("mis-201", 50, 50, 10, { category: "sold", description: "Sold" })]);
    const r = copyToFloor(source, 1, target, 2);
    assert.deepEqual(r.updated, ["mis-201"]);
    assert.deepEqual(r.added, ["mis-202"]);
    const kept = r.scene.shapes.find((s) => s.id === "mis-201")!;
    assert.deepEqual(kept.points, source[0].points);
    assert.equal(kept.category, "sold");
    assert.equal(kept.description, "Sold");
  });
  it("reports an outline that is already the same", () => {
    const target = scene("f2", [poly("mis-201", 10, 10, 10)]);
    assert.deepEqual(copyToFloor(source, 1, target, 2).unchanged, ["mis-201"]);
  });
  it("leaves the floor's other shapes alone and counts them", () => {
    const target = scene("f2", [poly("lobby", 70, 70)]);
    const r = copyToFloor(source, 1, target, 2);
    assert.equal(r.untouched, 1);
    assert.ok(r.scene.shapes.some((s) => s.id === "lobby"));
  });
  it("does not change the scene it was given", () => {
    const target = scene("f2");
    copyToFloor(source, 1, target, 2);
    assert.equal(target.shapes.length, 0);
  });
  it("keeps ids as they are when the target has no floor number", () => assert.deepEqual(copyToFloor(source, 1, scene("roof"), null).added, ["mis-101", "mis-102"]));
  it("uses the prefix asked for", () => assert.deepEqual(copyToFloor([source[0]], 1, scene("f2"), 2, "B-").added, ["B-201"]));
});
