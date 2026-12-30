import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findings, placeholderFor, placeholdersAfter } from "../lib/progress.ts";
import type { Shape } from "../lib/types.ts";
import { poly, project, scene } from "./helpers.mts";

/** The groups' ids with their items as "scene/shape". */
const run = (p: ReturnType<typeof project>) => Object.fromEntries(findings(p).map((g) => [g.id, g.items.map((i) => (i.shape ? `${i.scene}/${i.shape}` : i.scene))]));
const category = { id: "avail", label: "Available", color: "#0f0" };
/** A shape with a category, so it is not "bare". */
const ok = (id: string, extra = {}) => poly(id, 10, 10, 10, { category: "avail", ...extra });

describe("findings", () => {
  it("is quiet for a healthy project", () => {
    const p = project([scene("a", [ok("A-1", { link: "b" })]), scene("b", [ok("B-1")])], { categories: [category] });
    assert.deepEqual(run(p), {});
  });

  it("finds a start scene that does not exist", () => assert.deepEqual(run(project([scene("a", [ok("A-1")])], { startScene: "gone", categories: [category] })).start, ["a"]));

  it("finds links to a scene that is not there", () => {
    const p = project([scene("a", [ok("A-1", { link: "gone" })])], { categories: [category] });
    assert.deepEqual(run(p).broken, ["a/A-1"]);
  });

  it("finds scenes with the same URL name", () => assert.deepEqual(run(project([scene("a", [ok("A-1")]), scene("a", [ok("A-2")])], { categories: [category] }))["dup-scene"], ["a"]));

  it("finds two shapes with one id in a scene, but not the same id on two scenes", () => {
    const same = run(project([scene("a", [ok("A-1"), ok("A-1")])], { categories: [category] }));
    assert.deepEqual(same["dup-shape"], ["a/A-1"]);
    const across = run(project([scene("a", [ok("A-1", { link: "b" })]), scene("b", [ok("A-1")])], { categories: [category] }));
    assert.equal(across["dup-shape"], undefined);
    assert.deepEqual(across["shared-id"], ["a/A-1"]);
  });

  it("finds points outside the picture, including NaN, but not points on the edge", () => {
    const p = project([scene("a", [ok("in", { points: [[0, 0], [100, 0], [100, 100]] }), ok("out", { points: [[0, 0], [101, 0], [50, 50]] }), ok("nan", { points: [[0, 0], [NaN, 0], [50, 50]] }), ok("neg", { points: [[-0.1, 0], [10, 0], [5, 5]] })])], { categories: [category] });
    assert.deepEqual(run(p).outside, ["a/out", "a/nan", "a/neg"]);
  });

  it("finds shapes with too few points for their kind", () => {
    const p = project(
      [scene("a", [ok("two", { points: [[1, 1], [2, 2]] }), ok("line1", { kind: "line", points: [[1, 1]] }), ok("line2", { kind: "line", points: [[1, 1], [2, 2]] }), ok("pin", { kind: "pin", points: [[5, 5]] }), ok("nopin", { kind: "pin", points: [] })])],
      { categories: [category] },
    );
    assert.deepEqual(run(p).thin, ["a/two", "a/line1", "a/nopin"]);
  });

  it("finds a category that is not defined", () => assert.deepEqual(run(project([scene("a", [ok("A-1", { category: "nope" })])], { categories: [category] })).category, ["a/A-1"]));

  it("finds a scene without a picture or size", () => {
    const p = project([scene("a", [ok("A-1")], { image: "" }), scene("b", [ok("B-1")], { width: 0 }), scene("c", [ok("C-1")])], { categories: [category] });
    assert.deepEqual(run(p)["no-image"], ["a", "b"]);
  });

  it("finds scenes with nothing marked, and areas that say nothing", () => {
    const p = project([scene("a", [poly("bare")]), scene("b", [])], { categories: [category] });
    const r = run(p);
    assert.deepEqual(r.empty, ["b"]);
    assert.deepEqual(r.bare, ["a/bare"]);
  });

  it("does not call an area bare when the client's data names it", () => {
    const p = project([scene("a", [poly("A-1")])], { details: { "A-1": { status: "available" } } as never });
    assert.equal(run(p).bare, undefined);
  });

  it("finds scenes no link leads to from the start scene, following links across scenes", () => {
    const p = project([scene("a", [ok("A-1", { link: "b" })]), scene("b", [ok("B-1", { link: "c" })]), scene("c", [ok("C-1")]), scene("island", [ok("I-1")])], { categories: [category] });
    assert.deepEqual(run(p).unreachable, ["island"]);
  });

  it("does not loop on scenes that link to each other", () => {
    const p = project([scene("a", [ok("A-1", { link: "b" })]), scene("b", [ok("B-1", { link: "a" })])], { categories: [category] });
    assert.deepEqual(run(p), {});
  });

  it("lists the problems before the things to check, most important first", () => {
    const p = project([scene("a", [poly("bare", 1, 1, 1, { link: "gone" })])], { startScene: "gone" });
    const levels = findings(p).map((g) => g.level);
    assert.equal(levels.indexOf("check") === -1 || levels.indexOf("fix") < levels.indexOf("check"), true);
  });
});

describe("placeholders of a template project", () => {
  const box = (id: string, x: number): Shape => ({ id, label: id, kind: "polygon", points: [[x, 1], [x + 3, 1], [x + 3, 4], [x, 4]] });
  const pin: Shape = { id: "pin", label: "pin", kind: "pin", points: [[14.5, 2.5]] };
  const drawn: Shape = { id: "drawn", label: "drawn", kind: "polygon", points: [[40, 40], [60, 40], [60, 60]] };
  const [a, b, c] = [box("a", 1), box("b", 5), box("c", 9)];
  const all = [a, drawn, b, pin, c];
  it("takes a drawing only for the one selected, of its kind, not yet drawn", () => {
    assert.equal(placeholderFor(all, ["b"], "polygon"), b);
    assert.equal(placeholderFor(all, ["pin"], "pin"), pin);
    for (const [ids, kind] of [[["b"], "pin"], [["drawn"], "polygon"], [["a", "b"], "polygon"], [[], "polygon"]] as const) assert.equal(placeholderFor(all, [...ids], kind), undefined);
  });
  it("goes on to the next, back to the start, and ends", () => {
    assert.deepEqual(placeholdersAfter(all, b).map((s) => s.id), ["c", "a"]);
    assert.deepEqual(placeholdersAfter([b, drawn], b), []);
  });
});
