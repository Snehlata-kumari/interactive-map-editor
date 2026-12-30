import { School, Trees, Utensils, Waves } from "lucide-react";
import { AMENITIES, DISTANCE, popAt, run } from "./map-showcase-timeline";

const ICONS = { beach: Waves, school: School, park: Trees, dining: Utensils };

/** A rounded label with its text, centred on a point of the photo. */
export function Tag({ at: [x, y], text, width }: { at: readonly number[]; text: string; width: number }) {
  return (
    <>
      <rect x={x - width / 2} y={y - 65} width={width} height="130" rx="34" className="fill-surface" />
      <text x={x} y={y + 23} textAnchor="middle" fontSize="66" className="fill-ink font-semibold">
        {text}
      </text>
    </>
  );
}

/** The amenity pins and the measured distance. */
export function ShowcaseMarks() {
  const { from, to, label } = DISTANCE;
  const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const line = `M${from} L${to}`;
  return (
    <>
      <path d={line} pathLength={1} strokeDasharray="1" className="stroke-ink" strokeWidth="34" strokeLinecap="round" style={run("demo-measure", "linear")} />
      <path d={line} pathLength={1} strokeDasharray="1" className="stroke-on-fill" strokeWidth="16" strokeLinecap="round" style={run("demo-measure", "linear")} />
      {AMENITIES.map(({ id, name, at }, i) => {
        const Icon = ICONS[id];
        const [x, y] = at;
        return (
          <g key={id} style={popAt(`demo-amenity${i}`, at)}>
            <circle cx={x} cy={y} r="85" className="fill-action stroke-on-fill" strokeWidth="18" />
            <Icon x={x - 48} y={y - 48} width={96} height={96} className="text-on-fill" />
            <Tag at={[x, y + 180]} text={name} width={320} />
          </g>
        );
      })}
      <g style={popAt("demo-km", middle)}>
        <Tag at={middle} text={label} width={290} />
      </g>
    </>
  );
}
