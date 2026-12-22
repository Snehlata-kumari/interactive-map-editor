/**
 * The `ui` block: which on-screen parts a project shows, and where. Nothing
 * set = DEFAULT_UI, the viewer's standard layout. Order of precedence:
 * default < `preset` < `components`; below 768 px `mobile` goes on top.
 * No zod here: safe in the browser (the viewer imports this file directly).
 *
 * A component still needs its data: a filter panel shows only on scenes with
 * `filters`, a floor picker only where there are floors…
 */
import type { ContractUi, ContractUiComponents, ContractUiMobile } from "./schema.ts";

/** Every component with every setting filled in. A `width` left out = the component's own. */
export type ResolvedUi = { [K in keyof ContractUiComponents]-?: Settings<NonNullable<ContractUiComponents[K]>> };
type Settings<T> = Omit<Required<T>, "width"> & Pick<T, Extract<keyof T, "width">>;

export const DEFAULT_UI: ResolvedUi = {
  filter: { visible: true, position: "left", collapsed: false },
  search: { visible: true },
  unitList: { visible: false },
  legend: { visible: true, position: "bottom" },
  markerBar: { visible: true },
  floorPicker: { visible: true, position: "bottom-right" },
  zoomControls: { visible: true, position: "bottom-right" },
  projectTools: { visible: true, position: "bottom-right" },
  breadcrumb: { visible: true },
  detailPanel: { visible: true, position: "right", mode: "panel" },
};

export const UI_PRESETS: Record<NonNullable<ContractUi["preset"]>, ContractUiComponents> = {
  "sidebar-left": {},
  // The card moves across, so it never sits on a filter floating over a video scene.
  "sidebar-right": { filter: { position: "right" }, detailPanel: { position: "left" } },
  "map-only": { filter: { visible: false }, search: { visible: false }, legend: { visible: false }, markerBar: { visible: false } },
};

function merge(base: ResolvedUi, over: ContractUiComponents | ContractUiMobile | undefined): ResolvedUi {
  const out: Record<string, object> = { ...base };
  for (const [name, settings] of Object.entries(over ?? {}))
    if (name in out && settings) out[name] = { ...out[name], ...Object.fromEntries(Object.entries(settings).filter(([, v]) => v !== undefined)) };
  return out as ResolvedUi;
}

/** The layout on each side of 768 px. On phones the filter is a bottom sheet
 *  that starts closed and the legend sits bottom centre, whatever the desktop
 *  says, unless `mobile` sets them. */
export function resolveUi(ui: ContractUi | undefined): { desktop: ResolvedUi; mobile: ResolvedUi } {
  const desktop = merge(merge(DEFAULT_UI, ui?.preset && UI_PRESETS[ui.preset]), ui?.components);
  const phone = merge(desktop, { filter: { collapsed: true }, legend: { position: "bottom" } });
  return { desktop, mobile: merge(phone, ui?.mobile) };
}
