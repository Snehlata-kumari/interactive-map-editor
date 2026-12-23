"use client";

import { MapPinPlus, Plus, X } from "lucide-react";
import { useState } from "react";
import { BUTTON, HINT, ICON_ACTION_DANGER, INPUT, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { Section } from "@/components/molecules/section";
import { Select } from "@/components/molecules/select";
import { Slider } from "@/components/molecules/slider";
import { isGroup, newGroup, PIN_SIZE, PIN_STYLES, pinsIn, type PinStyle } from "@/lib/amenities";
import type { Category, Project } from "@/lib/types";
import { IconPicker } from "./icon-picker";

/**
 * Project tab: the groups of pins (Shopping, Schools, Gym…): name, colour,
 * icon (built-in or uploaded) and how the pins look. "Place on the image"
 * picks the Pin tool for that group.
 */
export function AmenitiesSection({ project, onChange, onPlace, onStatus }: {
  project: Project;
  onChange: (project: Project) => void;
  /** Start placing pins of this group. */
  onPlace: (groupId: string) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [open, setOpen] = useState<string>();
  const [name, setName] = useState("");
  const groups = project.categories.filter(isGroup);
  const set = (id: string, patch: Partial<Category>) => onChange({ ...project, categories: project.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const add = () => {
    if (!name.trim()) return;
    const group = newGroup(project, name.trim());
    onChange({ ...project, categories: [...project.categories, group] });
    setName("");
    setOpen(group.id);
  };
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
                  <span className="block text-[12px] text-ink-48">{pins} {pins === 1 ? "pin" : "pins"} · {open === g.id ? "Close" : "Edit"}</span>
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
                  <button type="button" className={`${ICON_ACTION_DANGER} !w-auto gap-1 px-1.5 text-[12px]`} onClick={() => remove(g.id)}>
                    <X className="size-3.5" aria-hidden />
                    Remove group{pins ? ` (its ${pins} ${pins === 1 ? "pin stays" : "pins stay"}, plain)` : ""}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className={INPUT} aria-label="New group" placeholder="e.g. Gym, Schools, Metro" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className={`${BUTTON} shrink-0`} disabled={!name.trim()}>
          <Plus className="size-3.5" aria-hidden />
          Add
        </button>
      </form>
    </Section>
  );
}
