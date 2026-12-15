/**
 * Units on a building filmed from a camera circling it (a drone orbit), for
 * any frame of the video. Shared by the editor and the viewer (copied from the
 * interactive-map-platform POC site, lib/orbit.mjs: keep the two in step).
 *
 * The building is modelled as a stack of `floors` floors whose plan is an
 * ellipse (half-width 1 across the face seen at angle 0, `ratio` the other
 * way). Measured `keys` give, at some frames, the y of the top and bottom
 * slab and the building's left/right edges at a few heights (all in percent
 * of the frame); frames between keys are interpolated. The camera's angle
 * round the building is `turn[0] + turn[1] × frame` (degrees). A unit is a
 * slice of one floor between two plan angles (`from`, `to`, degrees).
 *
 * Seen from the drone, a floor is an arc, not a straight line: above the
 * camera its ends drop, below it they rise, and it tilts as one side of the
 * oval comes nearer (and the other way where a twisting tower turns). Optional
 * `bends`, measured on the frames, give per frame `at`: [height, bow, tilt]
 * rows (height 0 = top slab … 1 = bottom slab), where a floor at u (−1 left
 * edge … 1 right edge) sits bow × (√(1 − u²) − 1) + tilt × u below its middle
 * (percent of the frame); interpolated between heights and between frames.
 *
 * A boxy building (`shape: "faces"`) is measured instead as a row of flat
 * faces: per key, `corners` [x, top, bottom] left to right (the building's
 * edges and the corners between its faces; a face out of view has two equal
 * corners). A unit is then a slice of one floor of one face: `from`/`to`
 * run 0–100 across the first face, 100–200 across the second, and so on,
 * spaced in perspective (a face's far end is shorter).
 *
 * @typedef {{ frame: number, top?: number, bottom?: number, edges?: number[][], corners?: number[][] }} OrbitKey  edges: [y, left, right]; corners: [x, top, bottom]
 * @typedef {{ shape?: "oval" | "faces", floors: number, ratio?: number, turn?: number[], spacing: number, keys: OrbitKey[], bends?: { frame: number, at: number[][] }[] }} Tower
 * @typedef {{ floor: number, from: number, to: number }} Slot  floor 1 = the lowest
 */

const RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;

/** A measured value at any frame: a smooth curve through the keys (a Hermite
 *  spline with Catmull-Rom slopes, scaled for uneven key spacing), so the
 *  outline moves at a steadily changing speed instead of jolting at each key;
 *  held at the first/last key outside them. @param {OrbitKey[]} keys @param {number} frame @param {(k: OrbitKey) => number} get */
function spline(keys, frame, get) {
  const i = keys.findIndex((k) => k.frame >= frame);
  if (i <= 0) return get(keys[i < 0 ? keys.length - 1 : 0]);
  const k1 = keys[i - 1], k2 = keys[i], k0 = keys[Math.max(0, i - 2)], k3 = keys[Math.min(keys.length - 1, i + 1)];
  const span = k2.frame - k1.frame, t = (frame - k1.frame) / span;
  const v0 = get(k0), v1 = get(k1), v2 = get(k2), v3 = get(k3);
  const m1 = k0 === k1 ? v2 - v1 : ((v2 - v0) * span) / (k2.frame - k0.frame);
  const m2 = k3 === k2 ? v2 - v1 : ((v3 - v1) * span) / (k3.frame - k1.frame);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * v2 + (t3 - t2) * m2;
}

/** A key's edges at height f (0 = top slab, 1 = bottom slab): [left, right]. */
function edgesAt(key, f) {
  const span = key.bottom - key.top;
  const pts = key.edges.map(([y, l, r]) => [(y - key.top) / span, l, r]).sort((a, b) => a[0] - b[0]);
  if (f <= pts[0][0]) return [pts[0][1], pts[0][2]];
  for (let i = 1; i < pts.length; i++)
    if (f <= pts[i][0]) {
      const t = (f - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return [lerp(pts[i - 1][1], pts[i][1], t), lerp(pts[i - 1][2], pts[i][2], t)];
    }
  const last = pts.at(-1);
  return [last[1], last[2]];
}

/** [bow, tilt] at height f of one `bends` entry. */
function profile(at, f) {
  if (f <= at[0][0]) return [at[0][1], at[0][2]];
  for (let i = 1; i < at.length; i++)
    if (f <= at[i][0]) {
      const t = (f - at[i - 1][0]) / (at[i][0] - at[i - 1][0]);
      return [lerp(at[i - 1][1], at[i][1], t), lerp(at[i - 1][2], at[i][2], t)];
    }
  return [at.at(-1)[1], at.at(-1)[2]];
}
/** How far below its middle the floor at height f appears at u, at a frame (see `bends`). */
function bendAt(tower, frame) {
  const b = tower.bends;
  if (!b?.length) return () => 0;
  let i = b.findIndex((k) => k.frame >= frame);
  const lo = b[i <= 0 ? (i === 0 ? 0 : b.length - 1) : i - 1], hi = b[i < 0 ? b.length - 1 : i];
  const t = hi.frame === lo.frame ? 0 : Math.min(1, Math.max(0, (frame - lo.frame) / (hi.frame - lo.frame)));
  return (f, u) => {
    const [b0, t0] = profile(lo.at, f), [b1, t1] = profile(hi.at, f);
    return lerp(b0, b1, t) * (Math.sqrt(Math.max(0, 1 - u * u)) - 1) + lerp(t0, t1, t) * u;
  };
}

/** The building at a frame: y, left and right at height f, and `bend`: how far
 *  below `y(f)` the floor at f appears at u (−1 left edge … 1 right edge).
 *  @param {Tower} tower @param {number} frame */
export function frameAt(tower, frame) {
  const keys = tower.keys;
  const top = spline(keys, frame, (k) => k.top), bottom = spline(keys, frame, (k) => k.bottom);
  return {
    y: (f) => lerp(top, bottom, f),
    bend: bendAt(tower, frame),
    edges: (f) => [spline(keys, frame, (k) => edgesAt(k, f)[0]), spline(keys, frame, (k) => edgesAt(k, f)[1])],
  };
}

/** Height (0 at the top slab … 1 at the bottom) of slab k, counted from the top;
 *  floors get thinner downwards by `spacing` (bottom gap / top gap). @param {Tower} tower @param {number} k */
export function slab(tower, k) {
  const n = tower.floors, gap = (i) => 1 + (tower.spacing - 1) * (i / Math.max(1, n - 1));
  let sum = 0, all = 0;
  for (let i = 0; i < n; i++) { if (i < k) sum += gap(i); all += gap(i); }
  return sum / all;
}

/** The camera's angle round the building at a frame (degrees). @param {Tower} tower @param {number} frame */
export const angleAt = (tower, frame) => tower.turn[0] + tower.turn[1] * frame;

/** Where plan angle psi appears across the building (−1 left edge … 1 right edge)
 *  at camera angle theta, and whether it faces the camera. */
function across(ratio, psi, theta) {
  const c = Math.cos(theta * RAD), s = Math.sin(theta * RAD), x = Math.cos(psi * RAD), y = ratio * Math.sin(psi * RAD);
  const half = Math.sqrt(c * c + ratio * ratio * s * s);
  return (x * c + y * s) / half;
}
/** The plan angles in view at camera angle theta: [start, end] (degrees, end > start). */
function inView(ratio, theta) {
  // Facing the camera when the rotated normal points at it: A cos psi + B sin psi < 0.
  const A = -Math.sin(theta * RAD), B = Math.cos(theta * RAD) / ratio, phi = Math.atan2(B, A) / RAD;
  return [phi + 90, phi + 270];
}

/** A boxy building's unit at a frame: a slice of one floor of one face. */
function faceUnitAt(tower, slot, frame) {
  const face = Math.floor(slot.from / 100);
  if (face + 1 >= tower.keys[0].corners.length) return null;
  const col = (i) => [0, 1, 2].map((k) => spline(tower.keys, frame, (key) => key.corners[i][k]));
  const [x0, top0, bot0] = col(face), [x1, top1, bot1] = col(face + 1);
  if (x1 - x0 < 0.8) return null;
  const h0 = bot0 - top0, h1 = bot1 - top1;
  // A point t of the way along the face, as a share of its width on screen.
  const across = (u) => (u * h1) / ((1 - u) * h0 + u * h1);
  const k = tower.floors - slot.floor;
  const ft = slab(tower, k), fb = slab(tower, k + 1);
  const at = (u, f) => {
    const s = across(u), top = lerp(top0, top1, s), bottom = lerp(bot0, bot1, s);
    const clip = (v) => +Math.min(100, Math.max(0, v)).toFixed(2);
    return [clip(lerp(x0, x1, s)), clip(lerp(top, bottom, f))];
  };
  const u0 = slot.from / 100 - face, u1 = slot.to / 100 - face;
  const pts = [at(u0, ft), at(u1, ft), at(u1, fb), at(u0, fb)];
  const w = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
  const h = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
  return w < 0.8 || h < 0.5 ? null : pts;
}

/** A unit's outline at a frame (percent points), or null when it faces away.
 *  @param {Tower} tower @param {Slot} slot @param {number} frame */
export function unitAt(tower, slot, frame) {
  if (tower.shape === "faces") return faceUnitAt(tower, slot, frame);
  const theta = angleAt(tower, frame);
  const [v0, v1] = inView(tower.ratio, theta);
  // The slot's angles moved next to the view window, then clipped to it.
  let a = slot.from, b = slot.to;
  while (b < v0) { a += 360; b += 360; }
  while (a > v1) { a -= 360; b -= 360; }
  const lo = Math.max(a, v0 + 1), hi = Math.min(b, v1 - 1);
  if (hi - lo < 4) return null;
  const at = frameAt(tower, frame);
  const k = tower.floors - slot.floor; // slab above the floor, from the top
  const ft = slab(tower, k), fb = slab(tower, k + 1);
  const steps = Math.max(2, Math.ceil((hi - lo) / 12));
  const line = (f, rev) => {
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const psi = lerp(lo, hi, rev ? 1 - i / steps : i / steps);
      const [l, r] = at.edges(f), u = across(tower.ratio, psi, theta);
      out.push([+((l + r) / 2 + ((r - l) / 2) * u).toFixed(2), +(at.y(f) + at.bend(f, u)).toFixed(2)]);
    }
    return out;
  };
  const pts = [...line(ft, false), ...line(fb, true)];
  // Too thin to tap (a sliver at the edge).
  const w = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
  return w < 0.8 ? null : pts;
}
