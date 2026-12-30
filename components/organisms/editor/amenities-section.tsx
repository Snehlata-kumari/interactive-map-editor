"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Checkbox } from "@/components/atoms/checkbox";
import { MapPinPlus, Plus, X } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BUTTON, HINT, ICON_ACTION_DANGER, INPUT, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { Slider } from "@/components/molecules/slider";
import { NEW_GROUP } from "@/lib/form-schemas";
import { hasGroupBar, isGroup, newGroup, PIN_SIZE, PIN_STYLES, pinsIn, type PinStyle } from "@/lib/amenities";
import type { Category, Project, Scene } from "@/lib/types";
import { withLook } from "@/lib/scene-look";
import { IconPicker } from "./icon-picker";

/**
 * Project tab: the groups of pins (Shopping, Schools, Gym…): name, colour,
 * icon (built-in or uploaded) and how the pins look. "Place on the image"
 * picks the Pin tool for that group.
 */
export function AmenitiesSection({ project, scene, onChange, onPlace, onStatus }: {
  project: Project;
  /** The open scene: its show / hide bar is set here. */
  scene?: Scene;
  onChange: (project: Project) => void;
  /** Start placing pins of this group. */
  onPlace: (groupId: string) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [open, setOpen] = useState<string>();
  const { register, control, handleSubmit, reset } = useForm({ mode: "onTouched", resolver: yupResolver(NEW_GROUP), defaultValues: { name: "" } });
  const name = useWatch({ control, name: "name" });
  const groups = project.categories.filter(isGroup);
  const set = (id: string, patch: Partial<Category>) => onChange({ ...project, categories: project.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const add = handleSubmit(({ name }) => {
    const group = newGroup(project, name);
    onChange({ ...project, categories: [...project.categories, group] });
    reset();
    setOpen(group.id);
  });
  const remove = (id: string) =>
    onChange({
      ...project,
      categories: project.categories.filter((c) => c.id !== id),
      scenes: project.scenes.map((s) => (s.shapes.some((x) => x.category === id) ? { ...s, shapes: s.shapes.map((x) => (x.category === id ? { ...x, category: undefined } : x)) } : s)),
    });

  return (
    <Section title="Amenities and landmarks">
      <p className={HINT}>Groups of pins. Visitors can show or hide each group.</p>
      <ul className="space-y-2">
        {groups.map((g) => {
          const pins = pinsIn(project, g.id);
          const style: PinStyle = g.pinStyle ?? "label";
          return (
            <li key={g.id} className="space-y-1.5 rounded-lg border border-hairline p-2">
              <div className="flex items-center gap-1.5">
                <IconPicker value={g.icon} color={g.color} size={32} onChange={(icon) => set(g.id, { icon })} onStatus={onStatus} />
                <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? undefined : g.id)}>
                  <span className="block truncate text-xs font-medium text-ink">{g.label}</span>
                  <span className="block text-xs text-ink-48">{pins} {pins === 1 ? "pin" : "pins"} · {open === g.id ? "Close" : "Edit"}</span>
                </button>
                <button type="button" className={`${BUTTON} !h-7 !px-2`} onClick={() => onPlace(g.id)} aria-label={`Place ${g.label} on the image`} title="Place on the image">
                  <MapPinPlus className="size-3.5" aria-hidden />
                </button>
              </div>
              {open === g.id && (
                <div className="space-y-1.5 border-t border-hairline pt-2">
                  <Field label="Name" value={g.label} onCommit={(label) => label.trim() && set(g.id, { label: label.trim() })} />
                  <label className={ROW}>
                    <LabelTip label="Colour" help="The pins' colour, also in the show / hide bar." />
                    <input type="color" aria-label={`Colour of ${g.label}`} value={g.color} onChange={(e) => set(g.id, { color: e.target.value })} className="h-7 w-10 cursor-pointer rounded border border-hairline" />
                  </label>
                  <label className={ROW}>
                    <LabelTip label="Style" help="How the pins look to visitors." />
                    <Select aria-label={`Style of ${g.label}`} value={style} options={[...PIN_STYLES]} onChange={(v) => set(g.id, { pinStyle: v as PinStyle })} />
                  </label>
                  <Slider label="Icon size" min={12} max={72} step={2} value={g.pinSize ?? PIN_SIZE[style]} format={(v) => `${v}px`} onChange={(v) => set(g.id, { pinSize: v === PIN_SIZE[style] ? undefined : v })} />
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <Checkbox checked={g.pinPulse ?? (style === "label" || style === "dot")} onCheckedChange={(isOn) => set(g.id, { pinPulse: isOn === true })} />
                    Pulsing pins
                  </label>
                  <button type="button" className={`${ICON_ACTION_DANGER} !w-auto gap-1 px-1.5 text-xs`} onClick={() => remove(g.id)}>
                    <X className="size-3.5" aria-hidden />
                    Remove group{pins ? ` (its ${pins} ${pins === 1 ? "pin stays" : "pins stay"}, plain)` : ""}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {scene?.shapes.some((s) => s.kind === "pin" && s.category) && (
        <label className="flex cursor-pointer items-start gap-1.5 text-xs">
          <Checkbox
            className="mt-0.5"
            checked={hasGroupBar(project, scene)}
            onCheckedChange={(isOn) => onChange(withLook(project, scene.id, { markerFilter: isOn === true }))}
          />
          <span>
            Show / hide bar on “{scene.title}” <span className="text-ink-48">— visitors switch its groups on and off (POC site)</span>
          </span>
        </label>
      )}
      <form
        className="flex gap-1.5"
        noValidate
        onSubmit={add}
      >
        <input className={INPUT} aria-label="New group" placeholder="e.g. Gym, Schools, Metro" maxLength={100} {...register("name")} />
        <button type="submit" className={`${BUTTON} shrink-0`} disabled={!name.trim()}>
          <Plus className="size-3.5" aria-hidden />
          Add
        </button>
      </form>
    </Section>
  );
}
