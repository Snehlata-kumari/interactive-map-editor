"use client";

import { useState } from "react";
import { BUTTON, HINT, LINK, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { Select } from "@/components/molecules/select";
import { AREA_LABELS, PIN_LABELS } from "@/lib/label-styles";
import { uploadImage } from "@/lib/scene-image";
import type { Shape } from "@/lib/types";

const AREA = [{ value: "default", label: "As the scene's" }, ...AREA_LABELS];
const PIN = [{ value: "default", label: "As its group's" }, ...PIN_LABELS];

/** Inspector → Appearance: the label of the selected areas or pins on the POC site. */
export function LabelField({ selected, onChange }: { selected: Shape[]; onChange: (patch: Partial<Shape>) => void }) {
  const [error, setError] = useState<string>();
  const pins = selected.every((s) => s.kind === "pin");
  if (!pins && !selected.every((s) => s.kind === "polygon")) return null;
  const styles = new Set(selected.map((s) => s.labelStyle ?? "default"));
  const value = styles.size === 1 ? [...styles][0] : "";
  const one = selected.length === 1 ? selected[0] : undefined;
  const callout = one?.callout ?? {};
  const set = (patch: Shape["callout"]) => onChange({ callout: { ...callout, ...patch } });
  return (
    <div className="space-y-1.5">
      <label className={ROW}>
        <LabelTip label="Label style" help="How its name shows on the POC site. The scene's own choice is in the scene settings → Look & effects, a group's in Project → Amenities and landmarks." />
        <Select aria-label="Label style" value={value} placeholder="— mixed —" options={pins ? PIN : AREA} onChange={(v) => onChange({ labelStyle: v as Shape["labelStyle"] })} />
      </label>
      {pins && value === "card" && one && (
        <>
          {!one.link && <p className={HINT}>Choose where it goes in <b>Opens scene</b> below: the card is a button to that scene, and shows once it has one.</p>}
          <Field label="Second line" placeholder="e.g. 3 towers" value={callout.subtitle ?? ""} onCommit={(v) => set({ subtitle: v || undefined })} />
          <Field label="Button" placeholder="Explore" value={callout.cta ?? ""} onCommit={(v) => set({ cta: v || undefined })} />
          <div className="flex items-center gap-2">
            <label className={`${BUTTON} flex-1`}>
              {callout.image ? "Replace photo" : "Upload a photo…"}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setError(undefined);
                  try {
                    set({ image: (await uploadImage(file)).src });
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
              />
            </label>
            {callout.image && <button type="button" className={LINK} onClick={() => set({ image: undefined })}>Use the scene&apos;s</button>}
          </div>
          <p className={HINT}>{error ?? "No photo: the picture of the scene it opens."}</p>
        </>
      )}
    </div>
  );
}
