/**
 * The demo on the sign-in pages, as one repeating timeline (percent of LOOP):
 * an area is traced, a route drawn, amenities pinned, a distance measured, then
 * a visitor clicks the area and gets its details. Each animation ends on the
 * finished picture, which is what reduced motion shows. Distances are samples.
 */
export const LOOP = "16s";

/** All positions are in the photo's own pixels. The building's outline, traced from it:
 *  wings, towers and spires, then back along the ground round the arch. */
export const CORNERS = [[3002, 906],[3002, 795],[3015, 778],[3042, 778],[3058, 758],[3075, 778],[3082, 772],[3102, 750],[3102, 734],[3132, 732],[3138, 682],[3152, 678],[3168, 639],[3184, 678],[3192, 681],[3194, 694],[3331, 692],[3329, 634],[3340, 631],[3342, 606],[3355, 573],[3368, 606],[3372, 632],[3382, 634],[3381, 655],[3420, 653],[3418, 644],[3450, 616],[3481, 644],[3481, 653],[3523, 654],[3521, 606],[3530, 602],[3532, 578],[3546, 546],[3562, 578],[3565, 604],[3573, 606],[3573, 659],[3712, 658],[3711, 631],[3722, 628],[3739, 589],[3754, 628],[3763, 631],[3764, 656],[3773, 658],[3774, 696],[3802, 700],[3804, 712],[3822, 718],[3824, 738],[3845, 711],[3862, 736],[3881, 739],[3889, 731],[3901, 745],[3908, 762],[3908, 908],[3522, 892],[3511, 868],[3502, 825],[3513, 800],[3511, 775],[3486, 738],[3454, 720],[3422, 738],[3395, 778],[3395, 805],[3405, 825],[3397, 868],[3385, 892]];
export const OUTLINE_PATH = `M${CORNERS.join(" L")} Z`;
/** Villa plots, traced the same way: one for each status. */
export const PLOTS = [
  [[3853, 2233], [3950, 2210], [4163, 2233], [4170, 2283], [4258, 2333], [4250, 2367], [3925, 2360], [3925, 2303], [3860, 2287]],
  [[4150, 1858], [4217, 1837], [4408, 1843], [4417, 1937], [4233, 1947], [4153, 1930]],
  [[1592, 2258], [1653, 2200], [1750, 2208], [1953, 2213], [2200, 2222], [2197, 2300], [1950, 2320], [1750, 2317], [1600, 2303]],
];
export const ROUTE = [[2760, 3070], [2886, 2815], [3117, 2250], [3271, 1736], [3384, 1248], [3430, 960]];
export const ROUTE_PATH = `M${ROUTE.join(" L")}`;
export const AMENITIES = [
  { id: "beach", name: "Beach", at: [2000, 1190] },
  { id: "school", name: "School", at: [2330, 1700] },
  { id: "park", name: "Park", at: [2350, 2730] },
  { id: "dining", name: "Dining", at: [3760, 1620] },
] as const;
/** From the traced building to the beach. */
export const DISTANCE = { from: [3003, 880], to: [2000, 1190], label: "0.8 km" };
/** Where the visitor clicks, and where the cursor waits. */
export const INSIDE = [3620, 780];
const START = [2600, 1250];

const TRACE_FROM = 3;
export const CLOSED = 28;
const ROUTE_FROM = 31;
const ROUTE_TO = 45;
export const amenityAt = (i: number) => 49 + i * 4;
const MEASURE_FROM = 66;
const MEASURE_TO = 72;
const VISIT = 78;
const END = 95;

/** When a line drawn from `from` to `to` reaches each of its points: by the length drawn so far. */
function reached(points: readonly (readonly number[])[], from: number, to: number) {
  const sides = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  const total = sides.reduce((a, b) => a + b, 0);
  let drawn = 0;
  return sides.map((side) => +(from + ((to - from) * (drawn += side)) / total).toFixed(2));
}
const cornerAt = reached([...CORNERS, CORNERS[0]], TRACE_FROM, CLOSED);
const reachedAt = reached(ROUTE, ROUTE_FROM, ROUTE_TO);

const at = (percent: number, [x, y]: readonly number[]) => `${percent}%{translate:${x}px ${y}px}`;
/** Hidden until `from`, shown until the loop starts again. */
const appear = (name: string, from: number) => `@keyframes ${name}{0%,${from}%{opacity:0;scale:.6}${from + 2}%,${END}%{opacity:1;scale:1}100%{opacity:0}}`;
/** A line that draws itself from `from` to `to`. */
const draw = (name: string, from: number, to: number) => `@keyframes ${name}{0%,${from}%{stroke-dashoffset:1;opacity:1}${to}%,${END}%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}`;
/** The light behind the tool in use. */
const shown = (name: string, from: number, to: number) => `@keyframes ${name}{0%,${from - 1}%,${to + 1}%,100%{opacity:0}${from}%,${to}%{opacity:1}}`;
/** A step of the caption, lit while it is happening. */
const lit = (name: string, from: number, to: number) => `@keyframes ${name}{0%,${from - 1}%,${to + 1}%,100%{opacity:.45}${from}%,${to}%{opacity:1}}`;

/** When each step of the caption happens. */
const STEP_TIMES = [
  [TRACE_FROM, CLOSED + 1],
  [ROUTE_FROM, ROUTE_TO + 2],
  [amenityAt(0), amenityAt(AMENITIES.length - 1) + 2],
  [MEASURE_FROM, MEASURE_TO + 2],
  [VISIT - 2, END],
];

const cursor = [
  at(0, START),
  ...CORNERS.map((c, i) => at(cornerAt[i], c)),
  at(CLOSED, CORNERS[0]),
  ...ROUTE.map((p, i) => at(reachedAt[i], p)),
  ...AMENITIES.map((a, i) => at(amenityAt(i), a.at)),
  at(MEASURE_FROM, DISTANCE.from),
  at(MEASURE_TO, DISTANCE.to),
  at(VISIT - 2, INSIDE),
  at(END, INSIDE),
  at(100, START),
];

export const KEYFRAMES = [
  `@keyframes demo-cursor{${cursor.join("")}}`,
  draw("demo-outline", TRACE_FROM, CLOSED),
  ...CORNERS.map((_, i) => appear(`demo-corner${i}`, cornerAt[i])),
  appear("demo-fill", CLOSED),
  ...PLOTS.map((_, i) => appear(`demo-plot${i}`, CLOSED - 3 + i)),
  appear("demo-legend", CLOSED - 3),
  draw("demo-route", ROUTE_FROM, ROUTE_TO),
  appear("demo-start", ROUTE_FROM),
  appear("demo-time", ROUTE_TO),
  `@keyframes demo-travel{0%,${ROUTE_TO}%{offset-distance:0%;opacity:0}${ROUTE_TO + 1}%{opacity:1}${END - 6}%{offset-distance:100%;opacity:1}${END - 4}%,100%{offset-distance:100%;opacity:0}}`,
  ...AMENITIES.map((_, i) => appear(`demo-amenity${i}`, amenityAt(i))),
  draw("demo-measure", MEASURE_FROM, MEASURE_TO),
  appear("demo-km", MEASURE_TO),
  appear("demo-result", VISIT),
  `@keyframes demo-click{0%,${VISIT - 2}%{opacity:0;r:20px}${VISIT - 1}%{opacity:1}${VISIT + 5}%,100%{opacity:0;r:170px}}`,
  ...STEP_TIMES.flatMap(([from, to], i) => [lit(`demo-step${i}`, from, to), shown(`demo-tool${i}`, from, to)]),
].join("");

export const run = (name: string, timing = "ease-in-out") => ({ animation: `${name} ${LOOP} ${timing} infinite` });
/** For a mark that grows from its own middle. */
export const popAt = (name: string, [x, y]: readonly number[]) => ({ ...run(name), transformOrigin: `${x}px ${y}px` });
