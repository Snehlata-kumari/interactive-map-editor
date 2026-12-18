import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSheet, readWorkbook } from "../lib/sheet.ts";
import { xlsx } from "./xlsx.mts";

const csv = (text: string, name = "units.csv") => readSheet(name, Buffer.from(text, "utf8"));

describe("csv", () => {
  it("reads headers and rows", () => assert.deepEqual(csv("Name,Area\nA-1,120\nA-2,95\n"), { headers: ["Name", "Area"], rows: [["A-1", "120"], ["A-2", "95"]], sheets: ["units.csv"], sheet: "units.csv" }));
  it("reads quoted cells with commas, quotes and line breaks", () => {
    const r = csv('Name,Note\n"Unit, A","He said ""hi""\nsecond line"\n');
    assert.deepEqual(r.rows, [["Unit, A", 'He said "hi"\nsecond line']]);
  });
  it("reads semicolons (Excel in many locales) and Windows line ends", () => assert.deepEqual(csv("Name;Area\r\nA-1;120\r\n").rows, [["A-1", "120"]]));
  it("drops a byte-order mark and blank lines, and trims headers", () => {
    const r = csv("\uFEFF Name , Area \n\n,\nA-1,120\n");
    assert.deepEqual(r.headers, ["Name", "Area"]);
    assert.deepEqual(r.rows, [["A-1", "120"]]);
  });
  it("treats a file that is not a zip as csv whatever its name", () => assert.deepEqual(readSheet("units.xlsx", Buffer.from("A,B\n1,2\n")).headers, ["A", "B"]));
});

describe("xlsx", () => {
  const book = xlsx({ Units: [["Unit", "Area", "Note"], ["A-1", "120", ""], ["A-2", "", "Corner & view"]], Towers: [["Tower", "Floors"], ["A", "8"]] });

  it("reads the first sheet by default, in column order, with gaps as empty text", () => {
    const r = readSheet("x.xlsx", book);
    assert.deepEqual(r.headers, ["Unit", "Area", "Note"]);
    assert.deepEqual(r.rows, [["A-1", "120", ""], ["A-2", "", "Corner & view"]]);
    assert.deepEqual(r.sheets, ["Units", "Towers"]);
    assert.equal(r.sheet, "Units");
  });
  it("reads the sheet asked for", () => {
    const r = readSheet("x.xlsx", book, "Towers");
    assert.deepEqual([r.sheet, r.headers, r.rows], ["Towers", ["Tower", "Floors"], [["A", "8"]]]);
  });
  it("says so when there is no such sheet", () => assert.throws(() => readSheet("x.xlsx", book, "Nope"), /no sheet called “Nope”/));
  it("skips a 'How to use' page that comes first", () => {
    const withNotes = xlsx({ "How to use": [["How this file works"], ["1. Fill in Areas"]], Areas: [["Scene", "Area ID"], ["a", "A-1"]] });
    const r = readSheet("x.xlsx", withNotes);
    assert.equal(r.sheet, "Areas");
    assert.deepEqual(r.headers, ["Scene", "Area ID"]);
  });
  it("skips a notes page by its name even when it has several columns", () => {
    const wide = xlsx({ Instructions: [["Step", "What to do"], ["1", "Fill in Units"]], Units: [["Unit", "Area"], ["A-1", "120"]] });
    assert.equal(readSheet("x.xlsx", wide).sheet, "Units");
  });
  it("still reads a notes sheet when it is the only one", () => assert.equal(readSheet("x.xlsx", xlsx({ "Read me": [["Only text"]] })).sheet, "Read me"));
  it("readWorkbook gives every sheet", () => {
    const all = readWorkbook("x.xlsx", book);
    assert.deepEqual(all.map((s) => s.name), ["Units", "Towers"]);
    assert.deepEqual(all[1].rows, [["A", "8"]]);
  });
  it("readWorkbook gives a csv as one sheet", () => assert.deepEqual(readWorkbook("a.csv", Buffer.from("A\n1\n")), [{ name: "a.csv", headers: ["A"], rows: [["1"]] }]));
  it("refuses a zip that is not a workbook", () => assert.throws(() => readSheet("x.xlsx", Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(40)])), /Not a readable|no sheet/));
});
