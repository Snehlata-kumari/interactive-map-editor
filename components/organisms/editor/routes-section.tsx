"use client";

import { DEFAULT_ROUTES, routeSettings, routeText } from "@/contract/routes.ts";
import { HINT, LINK, ROW } from "@/components/atoms/styles";
import { Toggle } from "@/components/molecules/toggle";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { Slider } from "@/components/molecules/slider";
import type { Project } from "@/lib/types";

type Settings = NonNullable<Project["routes"]>;

/** Project tab: what visitors see of the routes between places (time, distance, unit), and how the line looks. */
export function RoutesSection({ project, onChange }: { project: Project; onChange: (project: Project) => void }) {
  const now = routeSettings(project.routes);
  // Only what differs from the standard look is written.
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    const next = Object.fromEntries(Object.entries({ ...project.routes, [key]: value }).filter(([k, v]) => v !== DEFAULT_ROUTES[k as K]));
    onChange({ ...project, routes: Object.keys(next).length ? next : undefined });
  };
  const toggle = (key: "visible" | "showTime" | "showDistance" | "dashed" | "animate", label: string) => (
    <Toggle checked={now[key]} onChange={(v) => set(key, v)} className="w-full justify-between !px-0">
      {label}
    </Toggle>
  );
  const sample = routeText({ minutes: 12, distance: 7.8 }, project.routes);
  return (
    <Section
      title="Routes (viewer)"
      defaultOpen={false}
      action={
        project.routes && (
          <button type="button" className={LINK} onClick={() => onChange({ ...project, routes: undefined })}>
            Reset
          </button>
        )
      }
    >
      <p className={HINT}>Shown when a visitor picks a landmark that has a route. Add routes on the landmark itself.</p>
      {toggle("visible", "Show routes")}
      {now.visible && (
        <>
          <svg viewBox="0 0 240 44" className="w-full rounded-md bg-parchment" role="img" aria-label={`Example: ${sample || "line only"}`}>
            <path d="M16 34 Q120 -8 224 34" fill="none" stroke={now.color} strokeWidth={now.width} strokeLinecap="round" strokeDasharray={now.dashed ? `${now.width * 2} ${now.width * 2}` : undefined} />
            {sample && (
              <>
                <rect x={120 - sample.length * 3.4 - 8} y="4" width={sample.length * 6.8 + 16} height="19" rx="9.5" fill={now.color} className="stroke-on-fill" strokeWidth="1.5" />
                <text x="120" y="17.5" textAnchor="middle" fontSize="11" fontWeight="600" className="fill-on-fill">{sample}</text>
              </>
            )}
          </svg>
          {toggle("showTime", "Show the time")}
          {toggle("showDistance", "Show the distance")}
          {now.showDistance && (
            <label className={ROW}>
              <LabelTip label="Unit" help="Distances are stored in kilometres and shown in this unit." />
              <Select aria-label="Distance unit" value={now.unit} options={[{ value: "km", label: "Kilometres" }, { value: "mi", label: "Miles" }]} onChange={(v) => set("unit", v as "km" | "mi")} />
            </label>
          )}
          <label className={ROW}>
            <LabelTip label="Colour" help="The line's colour. A single route can have its own." />
            <input type="color" aria-label="Route colour" value={now.color} onChange={(e) => set("color", e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-hairline" />
          </label>
          <Slider label="Line width" min={1} max={16} value={now.width} format={(v) => `${v}px`} onChange={(v) => set("width", v)} />
          {toggle("dashed", "Dashed line")}
          {toggle("animate", "Line draws itself")}
        </>
      )}
    </Section>
  );
}
