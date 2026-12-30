"use client";

import { DEFAULT_ACCENT } from "@/lib/colours";
import { Checkbox } from "@/components/atoms/checkbox";
import { useState } from "react";
import type { PlotStyle, Project } from "@/lib/types";
import { LINK, SEGMENT, SEGMENTED, SEGMENT_ON } from "@/components/atoms/styles";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";

/**
 * How plots look in the viewer, without editing JSON: picks write the same
 * `style` object you'd write by hand (project-wide, or for one scene), so
 * the JSON stays the single source and can still be fine-tuned there.
 */

type Preset = "always" | "outline" | "hover";

const PRESETS: { id: Preset; label: string; style: PlotStyle }[] = [
  { id: "always", label: "Always visible (filled)", style: { fillOpacity: 0.35, hoverFillOpacity: 0.6, strokeWidth: 1.25, hoverStrokeWidth: undefined } },
  { id: "outline", label: "Outline only, filled on hover", style: { fillOpacity: 0, hoverFillOpacity: 0.4, strokeWidth: 1.5, hoverStrokeWidth: undefined } },
  { id: "hover", label: "Hidden — shown only on hover", style: { fillOpacity: 0, hoverFillOpacity: 0.5, strokeWidth: 0, hoverStrokeWidth: 2 } },
];

const matches = (style: PlotStyle, preset: PlotStyle) =>
  (Object.keys(preset) as (keyof PlotStyle)[]).every((k) => (style[k] ?? undefined) === (preset[k] ?? undefined));

/** Removes undefined keys; returns undefined for an empty style. */
function clean(style: PlotStyle): PlotStyle | undefined {
  const out = Object.fromEntries(Object.entries(style).filter(([, v]) => v !== undefined && v !== ""));
  return Object.keys(out).length ? (out as PlotStyle) : undefined;
}

export function PlotLook({ project, sceneId, onChange }: { project: Project; sceneId?: string; onChange: (p: Project) => void }) {
  const [scope, setScope] = useState<"project" | "scene">("project");
  const scene = project.scenes.find((s) => s.id === sceneId);
  const style: PlotStyle = (scope === "project" ? project.style : scene?.style) ?? {};
  // No style yet = the built-in default, which is "always".
  const preset = Object.keys(style).length === 0 ? "always" : PRESETS.find((p) => matches(style, p.style))?.id;
  const hoverColour = style.hoverFill;

  const write = (patch: PlotStyle) => {
    const next = clean({ ...style, ...patch });
    if (scope === "project") onChange({ ...project, style: next });
    else onChange({ ...project, scenes: project.scenes.map((s) => (s.id === sceneId ? { ...s, style: next } : s)) });
  };

  const reset = () => {
    if (scope === "project") onChange({ ...project, style: undefined });
    else onChange({ ...project, scenes: project.scenes.map((s) => (s.id === sceneId ? { ...s, style: undefined } : s)) });
  };

  return (
    <Section title="Area look (viewer)" defaultOpen={false}>
      <div className={`${SEGMENTED} flex w-full`} role="group" aria-label="Apply to">
        {(
          [
            ["project", "All scenes"],
            ["scene", "This scene"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={id === "scene" && !scene}
            aria-pressed={scope === id}
            onClick={() => setScope(id)}
            className={`flex-1 text-center disabled:cursor-default disabled:opacity-40 ${scope === id ? SEGMENT_ON : SEGMENT}`}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="block space-y-1">
        <LabelTip label="Show areas" help="How outlines look before a visitor touches them: always filled, outline only, or hidden until hover." />
        <Select
          value={preset ?? "custom"}
          onChange={(v) => write(PRESETS.find((p) => p.id === v)!.style)}
          options={[
            ...PRESETS.map((p) => ({ value: p.id, label: p.label })),
            ...(preset ? [] : [{ value: "custom", label: "Custom (set in JSON)" }]),
          ]}
        />
      </label>

      <label className="block space-y-1">
        <LabelTip label="Area names" help="Whether each name appears on a hover tooltip, is written on the map, or is left out." />
        <Select
          value={style.label ?? "hover"}
          onChange={(v) => write({ label: v as PlotStyle["label"] })}
          options={[
            { value: "hover", label: "In a tooltip on hover" },
            { value: "always", label: "Always written on the map" },
            { value: "none", label: "Never" },
          ]}
        />
      </label>

      <div className="space-y-1">
        <div className="flex h-7 items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <Checkbox
              checked={!!hoverColour}
              onCheckedChange={(isOn) => write(isOn === true ? { hoverFill: DEFAULT_ACCENT, hoverStroke: DEFAULT_ACCENT } : { hoverFill: undefined, hoverStroke: undefined })}
            />
            Colour on hover
          </label>
          {hoverColour && (
            <input
              type="color"
              value={hoverColour}
              onChange={(e) => write({ hoverFill: e.target.value, hoverStroke: e.target.value })}
              className="h-6 w-9 cursor-pointer rounded-md border border-hairline-strong bg-transparent p-0.5"
              aria-label="Hover colour"
            />
          )}
        </div>
        <p className="text-xs leading-snug text-ink-48">Off: the area keeps its own (category) colour, just stronger.</p>
      </div>

      <div className="flex items-start justify-between gap-2 border-t border-hairline pt-2.5">
        <p className="text-xs leading-snug text-ink-48">
          Saved as <code>style</code> on the {scope === "project" ? "project" : "scene"}. Fine-tune it in File → Edit JSON. A category&apos;s or plot&apos;s own style still wins.
        </p>
        {Object.keys(style).length > 0 && (
          <button type="button" className={`${LINK} shrink-0`} onClick={reset}>
            Reset
          </button>
        )}
      </div>
    </Section>
  );
}
