"use client";

import { ArrowLeftRight, ArrowRight, Footprints, Route as RouteIcon } from "lucide-react";
import { routeText, TRAVEL_MODES } from "@/contract/routes.ts";
import { BUTTON, HINT, INPUT, ROW } from "@/components/atoms/styles";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { isRoute, nearest, otherMode, placesOf } from "@/lib/routes";
import type { Project, Scene, Shape, ShapeRoute } from "@/lib/types";
import { RouteScale } from "./route-scale";

const MODES = [{ value: "", label: "Not said" }, ...Object.entries(TRAVEL_MODES).map(([value, label]) => ({ value, label }))];

/** Inspector: a route's ends, travel, distance and time; a plain line can become one; a place lists the routes to it. */
export function RouteFields({ project, scene, shape, onChange, onAdd, onSelect, onScale, onReturn, onMode }: {
  project: Project;
  scene: Scene;
  shape: Shape;
  onChange: (patch: Partial<Shape>) => void;
  /** A new route to this place from another. */
  onAdd: (fromId: string) => void;
  onSelect: (id: string) => void;
  onScale: (widthMetres: number | undefined) => void;
  /** Copies of the selected route: the other way round, or travelled differently. */
  onReturn: () => void;
  onMode: () => void;
}) {
  const places = placesOf(scene);
  const options = (not?: string) => places.filter((p) => p.id !== not).map((p) => ({ value: p.id, label: p.label === p.id ? p.id : `${p.label} (${p.id})` }));

  if (shape.kind === "line" && !shape.route) {
    const from = nearest(scene, shape.points[0]);
    const to = from && nearest(scene, shape.points.at(-1)!, from);
    return (
      <Section title="Route">
        <p className={HINT}>{from && to ? `Make this line the way from ${from.label} to ${to.label}. You can change both.` : "To make this line a route, first put pins at both ends."}</p>
        {from && to && (
          <button type="button" className={`${BUTTON} w-full`} onClick={() => onChange({ route: { from: from.id, to: to.id } })}>
            <RouteIcon className="size-3.5" aria-hidden />
            Make it a route
          </button>
        )}
        <RouteScale key={shape.id} scene={scene} shape={shape} onScale={onScale} />
      </Section>
    );
  }

  if (isRoute(shape)) {
    const { route } = shape;
    const set = (patch: Partial<ShapeRoute>) => onChange({ route: Object.fromEntries(Object.entries({ ...route, ...patch }).filter(([, v]) => v !== undefined)) as unknown as ShapeRoute });
    const number = (key: "distance" | "minutes", label: string, unit: string, help: string) => (
      <label className={ROW}>
        <LabelTip label={label} help={help} />
        <input
          type="number" min={0} step="any" className={INPUT} aria-label={`${label} (${unit})`} placeholder={unit} value={route[key] ?? ""}
          onChange={(e) => set({ [key]: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })}
        />
      </label>
    );
    const text = routeText(route, project.routes);
    return (
      <Section title="Route">
        <label className={ROW}>
          <LabelTip label="From" help="Where the route starts." />
          <Select aria-label="Route from" value={route.from} options={options(route.to)} onChange={(from) => set({ from })} />
        </label>
        <label className={ROW}>
          <LabelTip label="To" help="Visitors see this route when they pick this place." />
          <Select aria-label="Route to" value={route.to} options={options(route.from)} onChange={(to) => set({ to })} />
        </label>
        <label className={ROW}>
          <LabelTip label="Travel" help="For two ways between the same places, make a route for each: visitors choose." />
          <Select aria-label="Travel" value={route.mode ?? ""} options={MODES} onChange={(v) => set({ mode: (v || undefined) as ShapeRoute["mode"] })} />
        </label>
        {number("distance", "Distance", "km", "In kilometres. Type it, or set the map scale below to get a suggestion.")}
        {number("minutes", "Time", "min", "In minutes.")}
        <RouteScale key={shape.id} scene={scene} shape={shape} onScale={onScale} onUse={set} />
        <div className="grid gap-1.5">
          <button type="button" className={`${BUTTON} w-full`} onClick={onReturn}>
            <ArrowLeftRight className="size-3.5" aria-hidden />
            Add return route
          </button>
          <button type="button" className={`${BUTTON} w-full`} onClick={onMode}>
            <Footprints className="size-3.5" aria-hidden />
            {otherMode(route.mode) === "walk" ? "Add walking version" : "Add driving version"}
          </button>
        </div>
        <p className={HINT}>
          {text ? <>Visitors see “{text}”. </> : "Visitors see the line only. "}
          Drag the small dots on the line to follow the road. Colour: Appearance below, or Project → Routes for all.
        </p>
      </Section>
    );
  }

  const here = scene.shapes.filter(isRoute).filter((r) => r.route.to === shape.id);
  const others = options(shape.id);
  if (!others.length) return null;
  return (
    <Section title="Routes to here" defaultOpen={shape.kind === "pin"}>
      {here.length > 0 && (
        <ul className="space-y-1">
          {here.map((r) => (
            <li key={r.id}>
              <button type="button" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-hover" onClick={() => onSelect(r.id)}>
                <RouteIcon className="size-3.5 shrink-0 text-ink-48" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">From {places.find((p) => p.id === r.route.from)?.label}</span>
                  <span className="block text-xs text-ink-48">{[r.route.mode && TRAVEL_MODES[r.route.mode], routeText(r.route, { showDistance: true, showTime: true })].filter(Boolean).join(" · ") || "No time or distance yet"}</span>
                </span>
                <ArrowRight className="size-3.5 shrink-0 text-action" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Select aria-label="Add a route from" value="" options={[{ value: "", label: "Add a route from…" }, ...others]} onChange={(from) => from && onAdd(from)} />
    </Section>
  );
}
