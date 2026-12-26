"use client";

import { DEFAULT_ACCENT } from "@/lib/colours";
import { Checkbox } from "@/components/atoms/checkbox";
import { HINT, INPUT, LINK } from "@/components/atoms/styles";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { Slider } from "@/components/molecules/slider";
import { lookId, lookOf, LOOKS, type SceneLook, withLook, withPreset } from "@/lib/scene-look";
import type { Project, Scene } from "@/lib/types";

const CHECK = "flex cursor-pointer items-center gap-1.5 text-xs";
const percent = (v: number) => `${Math.round(v * 100)}%`;

/** Scene settings: how the open scene looks on the POC site. A ready look (as the
 *  POCs have them), then every setting it is made of. */
export function SceneLookSection({ project, scene, onChange }: { project: Project; scene: Scene; onChange: (project: Project) => void }) {
  const look = lookOf(project, scene);
  const set = (patch: SceneLook) => onChange(withLook(project, scene.id, patch));
  const style = look.hotspotStyle ?? "fill";
  const zone = style === "outline" && !!look.hotspotColor;
  const opacity = look.hotspotOpacity ?? { rest: style === "fill" ? 0.45 : zone && !look.hotspotRings ? 0.3 : 0, lit: zone ? 0.55 : 0.7 };
  const names = !look.showLabels ? "hover" : (look.labelStyle ?? "tag");
  return (
    <Section title="Look & effects (POC site)">
      <label className="block space-y-1">
        <LabelTip label="Ready look" help="The looks the POCs use. Picking one sets everything below; change any of it after." />
        <Select
          aria-label="Ready look"
          value={lookId(look) ?? "custom"}
          onChange={(id) => LOOKS.some((l) => l.id === id) && onChange(withLook(project, scene.id, { ...Object.fromEntries(Object.keys(look).map((k) => [k, undefined])), ...withPreset(look, id) }))}
          options={[...LOOKS.map((l) => ({ value: l.id, label: l.label })), ...(lookId(look) ? [] : [{ value: "custom", label: "Your own mix" }])]}
        />
      </label>

      <label className="block space-y-1">
        <LabelTip label="Areas" help="How outlines are drawn before a visitor points at them." />
        <Select
          aria-label="Areas"
          value={style}
          onChange={(v) => set({ hotspotStyle: v as SceneLook["hotspotStyle"] })}
          options={[
            { value: "fill", label: "Filled in their category's colour" },
            { value: "outline", label: "Outlined, or washed in one colour" },
            { value: "hidden", label: "Hidden until hover" },
            { value: "invisible", label: "Never drawn, still clickable" },
          ]}
        />
      </label>

      <div className="flex h-7 items-center gap-2">
        <label className={CHECK}>
          <Checkbox checked={!!look.hotspotColor} onCheckedChange={(isOn) => set({ hotspotColor: isOn === true ? DEFAULT_ACCENT : undefined })} />
          Highlight colour
        </label>
        {look.hotspotColor && <input type="color" aria-label="Highlight colour value" value={look.hotspotColor} onChange={(e) => set({ hotspotColor: e.target.value })} className="h-7 w-10 cursor-pointer rounded border border-hairline" />}
      </div>

      <label className={CHECK}>
        <Checkbox checked={!!look.hotspotBlink} onCheckedChange={(isOn) => set({ hotspotBlink: isOn === true || undefined })} />
        Areas blink (breathe in and out)
      </label>
      <label className={CHECK}>
        <Checkbox checked={!!look.hotspotRings} onCheckedChange={(isOn) => set({ hotspotRings: isOn === true || undefined })} />
        Blinking marker on each area
      </label>

      {(style === "fill" || zone || style === "hidden") && (
        <div className="space-y-1">
          {style !== "hidden" && <Slider label="Strength" min={0} max={1} step={0.01} value={opacity.rest} format={percent} onChange={(rest) => set({ hotspotOpacity: { ...opacity, rest } })} />}
          <Slider label="On hover" min={0} max={1} step={0.01} value={opacity.lit} format={percent} onChange={(lit) => set({ hotspotOpacity: { ...opacity, lit } })} />
          {look.hotspotOpacity && (
            <button type="button" className={LINK} onClick={() => set({ hotspotOpacity: undefined })}>
              Standard strength
            </button>
          )}
        </div>
      )}

      <label className="block space-y-1">
        <LabelTip label="Names" help="Name cards stand above each area on a thin line, with what it opens (units, how many are available)." />
        <Select
          aria-label="Names"
          value={names}
          onChange={(v) => set({ showLabels: v === "hover" ? undefined : true, labelStyle: v === "callout" ? "callout" : undefined })}
          options={[
            { value: "hover", label: "On hover" },
            { value: "tag", label: "Always, on the area" },
            { value: "callout", label: "Always, as a card above it" },
          ]}
        />
        {look.hotspotRings && names === "callout" && <span className={HINT}>Blinking markers carry the names themselves, so cards don&apos;t show.</span>}
      </label>

      <label className="block space-y-1">
        <LabelTip label="Picture" help="Fill the screen (edges may be cut) or always show all of it, e.g. a floor plan." />
        <Select
          aria-label="Picture"
          value={look.fit ?? "cover"}
          onChange={(v) => set({ fit: v === "contain" ? "contain" : undefined })}
          options={[
            { value: "cover", label: "Fills the screen" },
            { value: "contain", label: "Shows all of it" },
          ]}
        />
      </label>

      <label className="block space-y-1">
        <LabelTip label="Zoom button" help="A button on the card that zooms onto the area. Empty: no button." />
        <input className={INPUT} aria-label="Zoom button" placeholder="e.g. Explore Plan" value={look.explore ?? ""} onChange={(e) => set({ explore: e.target.value || undefined })} />
      </label>

      <button
        type="button"
        className={LINK}
        onClick={() => onChange({ ...project, scenes: project.scenes.map((s) => ({ ...s, look: { ...look, markerFilter: lookOf(project, s).markerFilter } })) })}
      >
        Use this look on every scene
      </button>
      <p className={HINT}>Shows on the POC site (View on POC), not on the image here.</p>
    </Section>
  );
}
