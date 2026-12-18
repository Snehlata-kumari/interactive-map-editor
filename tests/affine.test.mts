import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IDENTITY, applyAffine, composeAffine, fitAffine, fitError, fromPlacement, invertAffine, rotationDelta, scaleDelta, toPlacement, translateAffine } from "../lib/affine.ts";
import { fitHomography, mapperError, traceMapper } from "../lib/warp.ts";
import type { Affine, MatchPoint, Point } from "../lib/types.ts";
import { near } from "./helpers.mts";

const nearPoint = (a: Point, b: Point, eps = 1e-6) => {
  near(a[0], b[0], eps, "x");
  near(a[1], b[1], eps, "y");
};
const pairsFor = (m: Affine, from: Point[]) => from.map((p) => ({ from: p, to: applyAffine(m, p) }));
const corners: Point[] = [[0, 0], [100, 0], [100, 100], [0, 100]];

describe("applyAffine / invertAffine / composeAffine", () => {
  const m: Affine = [0.5, 0.1, 12, -0.1, 0.8, 5];
  it("the identity changes nothing", () => assert.deepEqual(applyAffine(IDENTITY, [37, 61]), [37, 61]));
  it("a ratio scales and a percent offset moves", () => assert.deepEqual(applyAffine([0.5, 0, 10, 0, 2, 0], [20, 10]), [20, 20]));
  it("inverting and applying brings a point back", () => nearPoint(applyAffine(invertAffine(m), applyAffine(m, [33, 71])), [33, 71]));
  it("a flat (non-invertible) map inverts to the identity instead of NaN", () => assert.deepEqual(invertAffine([1, 2, 0, 2, 4, 0]), IDENTITY));
  it("compose(a, b) is b first, then a", () => {
    const a: Affine = [2, 0, 0, 0, 2, 0];
    const b = translateAffine(IDENTITY, 5, 5);
    nearPoint(applyAffine(composeAffine(a, b), [1, 1]), applyAffine(a, applyAffine(b, [1, 1])));
  });
});

describe("fitAffine", () => {
  const truth: Affine = [0.62, 0.05, 14, -0.04, 0.58, 9];
  it("recovers the map from three matching points", () => {
    const fit = fitAffine(pairsFor(truth, [[10, 10], [80, 15], [40, 90]]))!;
    truth.forEach((v, i) => near(fit[i], v, 1e-6, `term ${i}`));
  });
  it("averages out click error with more points", () => {
    const noisy = pairsFor(truth, [[5, 5], [95, 5], [95, 95], [5, 95], [50, 50]]).map((p, i) => ({ ...p, to: [p.to[0] + (i % 2 ? 0.2 : -0.2), p.to[1] + (i % 2 ? -0.2 : 0.2)] as Point }));
    const fit = fitAffine(noisy)!;
    assert.ok(fitError(fit, noisy) < 0.4);
    assert.ok(fitError(fit, noisy) > 0);
  });
  it("needs three points", () => assert.equal(fitAffine(pairsFor(truth, [[0, 0], [100, 100]])), null));
  it("cannot be fitted when the points are in a line", () => assert.equal(fitAffine(pairsFor(truth, [[0, 0], [50, 50], [100, 100]])), null));
  it("fitError is 0 for an exact fit and for no points", () => {
    near(fitError(truth, pairsFor(truth, corners)), 0);
    assert.equal(fitError(truth, []), 0);
  });
});

describe("placement", () => {
  const sizes = { refW: 2000, refH: 1000, sceneW: 1600, sceneH: 1200 };
  it("toPlacement and fromPlacement are inverses", () => {
    const m: Affine = [0.4, 0.05, 20, -0.06, 0.9, 6];
    const back = fromPlacement(toPlacement(m, sizes), sizes);
    m.forEach((v, i) => near(back[i], v, 1e-9, `term ${i}`));
  });
  it("the identity places the reference over the whole scene, unrotated", () => {
    const p = toPlacement(IDENTITY, { refW: 1000, refH: 1000, sceneW: 1000, sceneH: 1000 });
    near(p.x, 50);
    near(p.y, 50);
    near(p.width, 100);
    near(p.height, 100);
    near(p.rotation, 0);
    near(p.skew, 0);
  });
  it("a 90° turn about the middle sends the right edge to the bottom (pixel space)", () => {
    const square = { sceneW: 1000, sceneH: 1000 };
    nearPoint(applyAffine(rotationDelta(90, [50, 50], square), [100, 50]), [50, 100]);
  });
  it("the same turn keeps its angle on a wide image (percents differ in size)", () => {
    const m = rotationDelta(30, [50, 50], { sceneW: 2000, sceneH: 1000 });
    near(toPlacement(m, { refW: 2000, refH: 1000, sceneW: 2000, sceneH: 1000 }).rotation, 30, 1e-6);
  });
  it("scaling about a point leaves that point where it is", () => nearPoint(applyAffine(scaleDelta(2, 3, 20, [30, 40], { sceneW: 1000, sceneH: 800 }), [30, 40]), [30, 40]));
});

describe("traceMapper", () => {
  const transform: Affine = [0.5, 0, 25, 0, 0.5, 25];
  it("is the plain affine without a warp", () => {
    const m = traceMapper({ transform });
    nearPoint(m.toScene([100, 100]), [75, 75]);
    nearPoint(m.toReference([75, 75]), [100, 100]);
    assert.equal(m.kind, "affine");
    assert.equal(m.triangles, null);
  });
  it("falls back to affine when there are too few points for the fit asked for", () => {
    const points: MatchPoint[] = [{ from: [0, 0], to: [1, 1] }, { from: [100, 0], to: [90, 5] }, { from: [0, 100], to: [3, 80] }];
    assert.equal(traceMapper({ transform, warp: "perspective", points }).kind, "affine");
    assert.equal(traceMapper({ transform, warp: "mesh", points: points.slice(0, 2) }).kind, "affine");
  });
  it("a mesh passes through every matching point exactly", () => {
    const points: MatchPoint[] = [{ from: [0, 0], to: [2, 3] }, { from: [100, 0], to: [95, 8] }, { from: [100, 100], to: [90, 96] }, { from: [0, 100], to: [6, 92] }, { from: [50, 50], to: [52, 47] }];
    const m = traceMapper({ transform, warp: "mesh", points });
    assert.equal(m.kind, "mesh");
    near(mapperError(m, points), 0, 1e-6);
  });
});

describe("perspective", () => {
  // A known homography: x' = (a x + b y + c) / (g x + h y + 1).
  const H = (x: number, y: number): Point => {
    const w = 0.002 * x + 0.001 * y + 1;
    return [(0.9 * x + 0.1 * y + 5) / w, (0.05 * x + 0.8 * y + 8) / w];
  };
  const points: MatchPoint[] = [[0, 0], [100, 0], [100, 100], [0, 100], [50, 50]].map((p) => ({ from: p as Point, to: H(p[0], p[1]) }));
  it("is recovered from matching points and predicts a spot that was not clicked", () => {
    const m = traceMapper({ transform: IDENTITY, warp: "perspective", points });
    assert.equal(m.kind, "perspective");
    nearPoint(m.toScene([30, 70]), H(30, 70), 1e-4);
    nearPoint(m.toReference(H(30, 70)), [30, 70], 1e-3);
    near(mapperError(m, points), 0, 1e-4);
  });
  it("needs four points", () => assert.equal(fitHomography(points.slice(0, 3)), null));
});
