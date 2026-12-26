import Image from "next/image";
import { ShowcaseCaption, ShowcaseChrome, STATUSES } from "./map-showcase-chrome";
import { ShowcaseMarks, Tag } from "./map-showcase-marks";
import { CORNERS, INSIDE, KEYFRAMES, OUTLINE_PATH, PLOTS, ROUTE, ROUTE_PATH, popAt, run } from "./map-showcase-timeline";

/** The photo's size in pixels; everything on it is drawn in the same units. */
const W = 5979;
const H = 3986;

/** A real photograph being turned into a clickable map: what the product does. */
export function MapShowcase({ className = "" }: { className?: string }) {
  return (
    <figure className={`relative overflow-hidden ${className}`}>
      <style>{KEYFRAMES}</style>
      <Image src="/palm-jumeirah/palm-jumeirah-view.jpg" alt="Palm Jumeirah from the air with a hotel and villas outlined, a route and nearby places" fill priority sizes="65vw" className="object-cover" />
      {/* "slice" crops exactly as object-cover does, so the drawings stay on their buildings. */}
      <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" fill="none">
        {PLOTS.map((plot, i) => (
          <path key={i} d={`M${plot.join(" L")} Z`} className={`${STATUSES[i].fill} stroke-on-fill`} strokeWidth="9" strokeLinejoin="round" style={popAt(`demo-plot${i}`, plot[0])} />
        ))}
        {/* The route: a white edge under the blue, so it reads on the road. */}
        <path d={ROUTE_PATH} pathLength={1} strokeDasharray="1" className="stroke-on-fill" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" style={run("demo-route", "linear")} />
        <path d={ROUTE_PATH} pathLength={1} strokeDasharray="1" className="stroke-action" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" style={run("demo-route", "linear")} />
        <circle cx={ROUTE[0][0]} cy={ROUTE[0][1]} r="42" className="fill-on-fill stroke-action" strokeWidth="20" style={popAt("demo-start", ROUTE[0])} />
        {/* A traveller along the route. */}
        <circle r="38" className="fill-action stroke-on-fill opacity-0" strokeWidth="14" style={{ ...run("demo-travel", "linear"), offsetPath: `path("${ROUTE_PATH}")` }} />
        <g style={popAt("demo-time", [2620, 2400])}>
          <Tag at={[2620, 2400]} text="2.4 km · 6 min" width={660} />
        </g>
        <path d={OUTLINE_PATH} className="fill-action/45" style={run("demo-fill")} />
        <path d={OUTLINE_PATH} pathLength={1} strokeDasharray="1" className="stroke-on-fill" strokeWidth="9" strokeLinejoin="round" style={run("demo-outline", "linear")} />
        {CORNERS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="8" className="fill-on-fill stroke-action" strokeWidth="4" style={popAt(`demo-corner${i}`, [x, y])} />
        ))}
        <ShowcaseMarks />
        <circle cx={INSIDE[0]} cy={INSIDE[1]} r="90" className="stroke-on-fill opacity-0" strokeWidth="14" style={run("demo-click", "ease-out")} />
        <g style={{ ...run("demo-cursor"), translate: `${INSIDE[0]}px ${INSIDE[1]}px` }}>
          <path d="M0 0 L0 150 L40 115 L70 180 L98 167 L68 104 L122 99 Z" className="fill-ink stroke-on-fill" strokeWidth="11" strokeLinejoin="round" />
        </g>
      </svg>
      <ShowcaseChrome />
      <ShowcaseCaption />
    </figure>
  );
}
