/**
 * Editing a project's `ui` block (contract/ui.ts): which parts of the viewer
 * show, and where. Only what differs from the standard layout is written, so
 * a project that changes nothing has no `ui`. Pure; the screen is
 * components/organisms/editor/layout-section.tsx.
 */
import type { ContractUi } from "../contract/schema.ts";
import { DEFAULT_UI, resolveUi, UI_PRESETS } from "../contract/ui.ts";
import type { ContractTemplate, UiComponentSpec } from "./templates/manifest.ts";
import type { z } from "zod";

export type LayoutSpec = z.infer<typeof UiComponentSpec>;
type PartId = LayoutSpec["id"];
export type Screen = "components" | "mobile";
export type Preset = keyof typeof UI_PRESETS;

/** Every part the viewer has, for a project whose template doesn't narrow it. */
export const ALL_PARTS: LayoutSpec[] = (
  [
    ["filter", "Filters", ["left", "right"]],
    ["search", "Search box"],
    ["unitList", "Unit list"],
    ["legend", "Colour legend", ["bottom", "bottom-left", "bottom-right"]],
    ["markerBar", "Marker groups"],
    ["floorPicker", "Floor picker", ["bottom-left", "bottom-right"]],
    ["zoomControls", "Zoom buttons", ["bottom-left", "bottom-right"]],
    ["projectTools", "Project tools", ["bottom-left", "bottom-right"]],
    ["breadcrumb", "Breadcrumb"],
    ["detailPanel", "Details card", ["left", "right"], ["panel", "drawer"]],
  ] as [PartId, string, string[]?, string[]?][]
).map(([id, label, positions, modes]) => ({ id, label, ...(positions && { positions }), ...(modes && { modes }), default: DEFAULT_UI[id] }));

export const partsOf = (t: ContractTemplate | undefined): LayoutSpec[] => t?.uiComponents ?? ALL_PARTS;

type Block = Record<string, Record<string, unknown>>;
const screenOf = (ui: ContractUi | undefined, screen: Screen) => resolveUi(ui)[screen === "mobile" ? "mobile" : "desktop"] as unknown as Block;

function withPart(ui: ContractUi | undefined, screen: Screen, id: PartId, settings: Record<string, unknown>): ContractUi {
  const block = { ...((ui?.[screen] ?? {}) as Block) };
  if (Object.keys(settings).length) block[id] = settings;
  else delete block[id];
  const next = { ...ui } as Record<string, unknown>;
  if (Object.keys(block).length) next[screen] = block;
  else delete next[screen];
  return next as ContractUi;
}

const orNone = (ui: ContractUi): ContractUi | undefined => (Object.keys(ui).length ? ui : undefined);

/** `ui` with one setting changed; not written when it is what shows anyway. */
export function setPart(ui: ContractUi | undefined, screen: Screen, id: PartId, key: string, value: unknown): ContractUi | undefined {
  const rest = { ...((ui?.[screen] as Block | undefined)?.[id] ?? {}) };
  delete rest[key];
  const without = withPart(ui, screen, id, rest);
  return orNone(screenOf(without, screen)[id][key] === value ? without : withPart(ui, screen, id, { ...rest, [key]: value }));
}

/** Presets that only use what `parts` offers. */
export const presetsFor = (parts: LayoutSpec[]): Preset[] =>
  (Object.keys(UI_PRESETS) as Preset[]).filter((p) =>
    Object.entries(UI_PRESETS[p]).every(([id, s]) => {
      const part = parts.find((x) => x.id === id);
      const position = (s as { position?: string }).position;
      return part && (!position || part.positions?.includes(position));
    }),
  );

/** `ui` on another preset. What presets decide is cleared from the project's
 *  own settings, or the choice would change nothing. */
export function setPreset(ui: ContractUi | undefined, preset: Preset): ContractUi | undefined {
  let next: ContractUi = { ...ui };
  for (const settings of Object.values(UI_PRESETS))
    for (const [id, s] of Object.entries(settings))
      for (const screen of ["components", "mobile"] as const) {
        const own = { ...((next[screen] as Block | undefined)?.[id] ?? {}) };
        for (const key of Object.keys(s)) delete own[key];
        next = withPart(next, screen, id as PartId, own);
      }
  if (preset === "sidebar-left") delete next.preset; // the standard layout
  else next.preset = preset;
  return orNone(next);
}
