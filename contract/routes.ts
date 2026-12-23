/**
 * 1.5: routes between two places on a scene (`scene.routes`) and how the
 * project shows them (`project.routes`). Distances are kilometres and times
 * minutes in the file; the settings decide which of them visitors see, and in
 * which unit. No zod here: safe in the browser.
 */
import type { ContractRoute, ContractRouteSettings } from "./schema.ts";

export const DEFAULT_ROUTES: Required<ContractRouteSettings> = {
  visible: true,
  showDistance: true,
  showTime: true,
  unit: "km",
  color: "#2563eb",
  width: 4,
  dashed: false,
  animate: true,
};

export const TRAVEL_MODES: Record<NonNullable<ContractRoute["mode"]>, string> = { drive: "By car", walk: "On foot", cycle: "By bike", transit: "Public transport" };

export const routeSettings = (settings: ContractRouteSettings | undefined): Required<ContractRouteSettings> => ({
  ...DEFAULT_ROUTES,
  ...Object.fromEntries(Object.entries(settings ?? {}).filter(([, v]) => v !== undefined)),
});

const KM_PER_MILE = 1.609344;

/** 0.45 → "450 m", 8.42 → "8.4 km", 23.4 → "23 km" (or "0.3 mi", "5.2 mi"). */
export function distanceText(km: number, unit: "km" | "mi"): string {
  if (unit === "km" && km < 1) return `${Math.round(km * 1000)} m`;
  const n = unit === "km" ? km : km / KM_PER_MILE;
  return `${n < 10 ? Number(n.toFixed(1)) : Math.round(n)} ${unit}`;
}

/** 12 → "12 min", 75 → "1 h 15 min". */
export function timeText(minutes: number): string {
  const all = Math.max(minutes > 0 ? 1 : 0, Math.round(minutes));
  const h = Math.floor(all / 60), m = all % 60;
  return [h ? `${h} h` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** What visitors read about a route, by the project's settings: "12 min · 8.4 km" ("" = nothing to say). */
export function routeText(route: Pick<ContractRoute, "distance" | "minutes">, settings: ContractRouteSettings | undefined): string {
  const s = routeSettings(settings);
  return [s.showTime && route.minutes !== undefined && timeText(route.minutes), s.showDistance && route.distance !== undefined && distanceText(route.distance, s.unit)].filter(Boolean).join(" · ");
}
