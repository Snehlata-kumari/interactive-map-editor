import { Eye, MapPin, MousePointer2, Pentagon, Spline } from "lucide-react";
import { run } from "./map-showcase-timeline";

export const STATUSES = [
  { name: "Available", dot: "bg-success", fill: "fill-success/55" },
  { name: "Reserved", dot: "bg-warning", fill: "fill-warning/55" },
  { name: "Sold", dot: "bg-danger", fill: "fill-danger/55" },
];
const STEPS = ["Trace areas", "Draw route", "Add amenities", "Show distance", "Explore"];
/** The editor's tools, and the steps of the demo each is in use for. */
const TOOLS = [
  { name: "Select", Icon: MousePointer2, steps: [] },
  { name: "Area", Icon: Pentagon, steps: [0] },
  { name: "Line", Icon: Spline, steps: [1, 3] },
  { name: "Pin", Icon: MapPin, steps: [2] },
  { name: "Preview", Icon: Eye, steps: [4] },
];

/** What floats over the photo, as in the editor and the published map. All figures are samples. */
export function ShowcaseChrome() {
  return (
    <div aria-hidden>
      <ul className="absolute top-4 left-4 flex gap-3 rounded-lg bg-surface px-3 py-2 text-ink shadow-lg" style={run("demo-legend")}>
        {STATUSES.map((s) => (
          <li key={s.name} className="flex items-center gap-1.5 font-medium">
            <span className={`size-2 rounded-full ${s.dot}`} />
            {s.name}
          </li>
        ))}
      </ul>

      <div className="absolute top-4 right-4 flex gap-0.5 rounded-xl bg-tile p-1 text-on-fill shadow-lg">
        {TOOLS.map(({ name, Icon, steps }) => (
          <span key={name} className="relative flex size-7 items-center justify-center">
            {steps.map((step) => (
              <span key={step} className="absolute inset-0 rounded-lg bg-action opacity-0" style={run(`demo-tool${step}`, "linear")} />
            ))}
            <Icon className="relative size-4" />
          </span>
        ))}
      </div>

      <div className="absolute right-4 bottom-36 w-60 rounded-xl bg-surface p-3 text-ink shadow-lg" style={run("demo-result")}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-md font-semibold">Resort hotel</p>
          <span className="rounded-md bg-success/10 px-1.5 py-0.5 font-medium text-success">Available</span>
        </div>
        <p className="mt-1 text-ink-48 tabular-nums">Plot A-12 · 1,240 m² · 6 min drive</p>
        <p className="mt-3 rounded-md bg-action py-1.5 text-center font-medium text-on-fill">View floor plan</p>
      </div>
    </div>
  );
}

/** The line under the photo: what is happening, step by step. */
export function ShowcaseCaption() {
  return (
    <figcaption className="absolute inset-x-4 bottom-4 rounded-xl bg-surface p-4 text-ink shadow-lg">
      <p className="text-base font-semibold tracking-tight">From a photo to a clickable map</p>
      <p className="mt-1 text-ink-48">Trace buildings, draw routes, pin what is nearby and show how far it is.</p>
      <ol className="mt-3 grid grid-cols-5 gap-2">
        {STEPS.map((step, i) => (
          <li key={step} className="border-t-2 border-action pt-2 font-medium" style={run(`demo-step${i}`, "linear")}>
            {step}
          </li>
        ))}
      </ol>
    </figcaption>
  );
}
