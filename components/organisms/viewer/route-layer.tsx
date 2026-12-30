"use client";

import { useEffect, useState } from "react";
import { routeSettings, routeText, TRAVEL_MODES } from "@/contract/routes.ts";
import { toSvgPoints } from "@/lib/geometry";
import { partialLine } from "@/lib/route-draw";
import type { Point, Project, Shape } from "@/lib/types";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const DRAW_MS = 1400;

interface Props {
  /** The routes to the picked place. Key this by that place, so it draws again. */
  routes: (Shape & { route: NonNullable<Shape["route"]> })[];
  settings: Project["routes"];
  aspect: number;
  zoom: number;
  overlay: { viewBox: string; style: React.CSSProperties };
}

/** 0 → 1 once, easing out; 1 at once when it shouldn't move. */
function useDrawn(isAnimated: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!isAnimated) return;
    let frame = 0, start = 0;
    const step = (now: number) => {
      start ||= now;
      const done = Math.min(1, (now - start) / DRAW_MS);
      setT(1 - (1 - done) ** 2);
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isAnimated]);
  return isAnimated ? t : 1;
}

/** The way to the picked place: the line draws itself, then says how long and how far. */
export function RouteLayer({ routes, settings, aspect, zoom, overlay }: Props) {
  const look = routeSettings(settings);
  const still = useReducedMotion();
  const t = useDrawn(look.animate && !still);

  // Two ways over the same path (by car, on foot) share one label.
  const labels = new Map<string, { at: Point; lines: string[] }>();
  for (const { points, route } of routes) {
    const half = partialLine(points, 0.5, aspect);
    const at = half[half.length - 1];
    const text = routeText(route, settings);
    if (!text) continue;
    const key = at.join();
    const label = labels.get(key) ?? { at, lines: [] };
    label.lines.push(route.mode && routes.length > 1 ? `${TRAVEL_MODES[route.mode]}: ${text}` : text);
    labels.set(key, label);
  }

  return (
    <>
      <svg viewBox={overlay.viewBox} preserveAspectRatio="none" style={{ ...overlay.style, pointerEvents: "none" }} aria-hidden>
        {routes.map((r) => {
          const points = toSvgPoints(partialLine(r.points, t, aspect));
          const line = { points, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, vectorEffect: "non-scaling-stroke" as const };
          return (
            <g key={r.id}>
              {/* A light edge, so the line reads on any picture. */}
              <polyline {...line} className="stroke-on-fill" strokeWidth={look.width + 3} />
              <polyline {...line} stroke={r.color ?? look.color} strokeWidth={look.width} strokeDasharray={look.dashed ? `${look.width * 2} ${look.width * 2}` : undefined} />
            </g>
          );
        })}
      </svg>
      <div role="status">
        {t >= 1 &&
          [...labels.values()].map(({ at: [x, y], lines }) => (
            <div key={`${x},${y}`} className="pointer-events-none absolute" style={{ left: `${x}%`, top: `${y}%` }}>
              <div
                className="animate-fade w-max rounded-xl border-2 border-on-fill px-3 py-1 text-center text-xs font-semibold text-on-fill shadow-lift"
                style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, background: look.color }}
              >
                {lines.map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </div>
            </div>
          ))}
      </div>
    </>
  );
}
