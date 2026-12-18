import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextSteps } from "../lib/next-steps.ts";
import { poly, project, scene } from "./helpers.mts";

const done = (p: ReturnType<typeof project>, saved = false) => Object.fromEntries(nextSteps(p, p.scenes[0], saved).map((s) => [s.id, s.done]));

describe("nextSteps", () => {
  it("starts with nothing done on an empty scene", () => {
    const d = done(project([scene("a")]));
    assert.equal(d.trace, false);
    assert.equal(d.save, false);
  });

  it("ticks tracing, naming and colour as they happen", () => {
    const p = project([scene("a", [poly("A-1", 10, 10, 10, { label: "Plot one", category: "x" })])], { categories: [{ id: "x", label: "X", color: "#000" }] });
    const d = done(p, true);
    assert.deepEqual([d.trace, d.name, d.category, d.save], [true, true, true, true]);
  });

  it("does not count an id as a name", () => assert.equal(done(project([scene("a", [poly("A-1")])])).name, false));

  it("asks for links and a start picture only when there is more than one scene", () => {
    assert.equal("link" in done(project([scene("a")])), false);
    assert.equal("start" in done(project([scene("a")])), false);
    assert.equal(done(project([scene("a"), scene("b")])).link, false);
    assert.equal(done(project([scene("a", [poly("A-1", 1, 1, 5, { link: "b" })]), scene("b")])).link, true);
  });

  it("notices a start scene that is gone", () => assert.equal(done(project([scene("a"), scene("b")], { startScene: "gone" })).start, false));
});
