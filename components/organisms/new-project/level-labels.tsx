"use client";

import { HINT, LABEL } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { plural, type Draft } from "@/lib/draft";
import { labelStyleName } from "@/lib/label-styles";
import type { ContractTemplate, LabelStyleId } from "@/lib/templates/manifest";

/** How the names of each level's items show on the site, from the styles the template offers. Not chosen: the standard look. */
export function LevelLabels({ template, draft, onChange }: { template: ContractTemplate; draft: Draft; onChange: (labels: Draft["labels"]) => void }) {
  const levels = template.levels.filter((l) => l.labelStyles?.length && draft.entities.some((e) => e.type === l.type));
  if (!levels.length) return null;
  const set = (level: string, style: string) => {
    const next = { ...draft.labels };
    if (style) next[level] = style as LabelStyleId;
    else delete next[level];
    onChange(Object.keys(next).length ? next : undefined);
  };
  return (
    <div className="space-y-2 border-t border-hairline pt-3">
      <h3 className="text-xs font-semibold text-ink">Label styles (optional)</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {levels.map((l) => (
          <div key={l.type} className="space-y-1">
            <span className={LABEL}>{plural(l.label, 2).replace(/^./, (c) => c.toUpperCase())}</span>
            <Select
              aria-label={`Label style: ${l.label}`}
              value={draft.labels?.[l.type] ?? ""}
              onChange={(v) => set(l.type, v)}
              options={[{ value: "", label: "Standard" }, ...l.labelStyles!.map((s) => ({ value: s, label: labelStyleName(s) }))]}
            />
          </div>
        ))}
      </div>
      <p className={HINT}>How their names show on the site. One item can have its own in the editor (Inspector → Appearance).</p>
    </div>
  );
}
