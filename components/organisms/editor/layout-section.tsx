"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { useState } from "react";
import type { ContractUi } from "@/contract/schema.ts";
import { resolveUi } from "@/contract/ui.ts";
import { HINT, LINK, SEGMENT, SEGMENTED, SEGMENT_ON } from "@/components/atoms/styles";
import { Toggle } from "@/components/molecules/toggle";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { templateOf } from "@/lib/template-data";
import type { Project } from "@/lib/types";
import { type LayoutSpec, partsOf, type Preset, presetsFor, type Screen, setPart, setPreset } from "@/lib/ui-layout";
import { useTemplates } from "@/lib/use-templates";

const PRESETS: Record<Preset, string> = { "sidebar-left": "Filters on the left (standard)", "sidebar-right": "Filters on the right", "map-only": "Map only" };
const CHOICES: Record<string, string> = { left: "Left", right: "Right", bottom: "Bottom centre", "bottom-left": "Bottom left", "bottom-right": "Bottom right", panel: "Floating card", drawer: "Full-height drawer" };
type Settings = { visible: boolean; position?: string; mode?: string; collapsed?: boolean };

/**
 * Project tab: which parts of the viewer show, and where (the contract's
 * `ui`), for computers and for phones. What can be changed is the template's
 * `uiComponents`, or everything the viewer has.
 */
export function LayoutSection({ project, onChange }: { project: Project; onChange: (project: Project) => void }) {
  const templates = useTemplates();
  const [screen, setScreen] = useState<Screen>("components");
  const parts = partsOf(templateOf(project, templates ?? []));
  const ui = project.contract ? project.contract.ui : project.ui;
  const write = (next: ContractUi | undefined) => onChange(project.contract ? { ...project, contract: { ...project.contract, ui: next } } : { ...project, ui: next });
  const phone = screen === "mobile";
  const now = resolveUi(ui)[phone ? "mobile" : "desktop"] as unknown as Record<LayoutSpec["id"], Settings>;
  const presets = presetsFor(parts);
  const choice = (part: LayoutSpec, key: "position" | "mode", list: string[] | undefined) =>
    list && list.length > 1 && (
      <Select aria-label={`${part.label}: ${key}`} value={String(now[part.id][key])} options={list.map((v) => ({ value: v, label: CHOICES[v] ?? v }))} onChange={(v) => write(setPart(ui, screen, part.id, key, v))} />
    );
  return (
    <Section
      title="Layout (POC site)"
      defaultOpen={false}
      action={
        ui && (
          <button type="button" className={LINK} onClick={() => write(undefined)}>
            Reset
          </button>
        )
      }
    >
      {presets.length > 1 && (
        <label className="block space-y-1">
          <LabelTip label="Start from" help="A ready layout. Picking one also resets the parts it places." />
          <Select aria-label="Start from" value={ui?.preset ?? "sidebar-left"} options={presets.map((p) => ({ value: p, label: PRESETS[p] }))} onChange={(v) => write(setPreset(ui, v as Preset))} />
        </label>
      )}
      <div className={`${SEGMENTED} flex w-full`} role="group" aria-label="Screen">
        {(["components", "mobile"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={screen === s} className={`${screen === s ? SEGMENT_ON : SEGMENT} flex-1`} onClick={() => setScreen(s)}>
            {s === "mobile" ? "Phones" : "Computers"}
          </button>
        ))}
      </div>
      <Sketch now={now} phone={phone} />
      <ul className="space-y-1.5">
        {parts.map((part) => {
          const settings = now[part.id];
          // On phones the filter and the card are sheets at the bottom: no side.
          const sheet = phone && (part.id === "filter" || part.id === "detailPanel");
          return (
            <li key={part.id} className="space-y-1">
              <Toggle checked={settings.visible} onChange={(v) => write(setPart(ui, screen, part.id, "visible", v))} className="w-full justify-between !px-0">
                {part.label}
              </Toggle>
              {settings.visible && (
                <div className="space-y-1 empty:hidden">
                  {!sheet && choice(part, "position", part.positions)}
                  {!sheet && choice(part, "mode", part.modes)}
                  {part.id === "filter" && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-80">
                      <Checkbox checked={!!settings.collapsed} onCheckedChange={(isOn) => write(setPart(ui, screen, part.id, "collapsed", isOn === true))} /> Starts closed
                    </label>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className={HINT}>{phone ? "Phones follow the computer layout unless changed here." : "A part still needs its data: the floor picker shows only where there are floors."}</p>
    </Section>
  );
}

/** A small picture of where things sit. */
function Sketch({ now, phone }: { now: Record<LayoutSpec["id"], Settings>; phone: boolean }) {
  const { filter, unitList, legend, breadcrumb, detailPanel, zoomControls, projectTools, floorPicker, markerBar } = now;
  const box = "absolute rounded-[3px] bg-action/60";
  const [w, h] = phone ? [84, 150] : [240, 135];
  const panel = (filter.visible || unitList.visible) && !filter.collapsed;
  const side = !phone && panel ? 52 : 0;
  const start = filter.position === "left" ? side : 0;
  const end = filter.position === "right" ? side : 0;
  const corner = (c: Settings) => c.visible && (c.position === "bottom-left" ? "left" : "right");
  const columns = (["left", "right"] as const).map((s) => [s, [zoomControls, projectTools, floorPicker].filter((c) => corner(c) === s).length] as const);
  const legendAt = legend.position === "bottom-left" ? { left: start + 20 } : legend.position === "bottom-right" ? { right: end + 20 } : { left: start + (w - start - end) / 2 - 20 };
  return (
    <div className="mx-auto overflow-hidden rounded-md border border-hairline-strong bg-parchment" style={{ width: w, height: h, position: "relative" }} aria-hidden>
      {side > 0 && <div className="absolute inset-y-0 bg-ink/15" style={{ width: side, [filter.position === "right" ? "right" : "left"]: 0 }} />}
      {breadcrumb.visible && <div className={box} style={{ left: start + 6, top: 6, width: phone ? 36 : 60, height: 7 }} />}
      {(legend.visible || markerBar.visible) && <div className={box} style={{ ...legendAt, bottom: 6, width: 40, height: 7 }} />}
      {columns.map(([s, count]) => count > 0 && <div key={s} className={box} style={{ [s]: (s === "left" ? start : end) + 6, bottom: 6, width: 8, height: count * 14 }} />)}
      {detailPanel.visible &&
        (phone ? (
          <div className="absolute inset-x-1.5 rounded-[3px] bg-ink/30" style={{ bottom: 24, height: 44 }} />
        ) : (
          <div className="absolute rounded-[3px] bg-ink/30" style={{ [detailPanel.position === "left" ? "left" : "right"]: (detailPanel.position === "left" ? start : end) + (detailPanel.mode === "drawer" ? 0 : 18), top: 18, width: 46, height: detailPanel.mode === "drawer" ? h - 18 : 72 }} />
        ))}
    </div>
  );
}
