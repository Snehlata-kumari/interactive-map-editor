"use client";

import { DEFAULT_OPTION_COLOUR } from "@/lib/colours";
import { HINT, LABEL } from "@/components/atoms/styles";
import { Section } from "@/components/molecules/section";
import { recolour } from "@/lib/landmark-sheet";
import type { Project } from "@/lib/types";

/** Project tab, projects in the POC site's format: the colour of every filter's options (and of the outlines coloured by it). */
export function FilterColoursSection({ project, onChange }: { project: Project; onChange: (project: Project) => void }) {
  const filters = Object.entries(project.contract?.categories ?? {}).filter(([, c]) => c.options.length);
  if (!filters.length) return null;
  const used = new Set(project.scenes.map((s) => s.colorBy));
  return (
    <Section title="Filter colours" defaultOpen={false}>
      <p className={HINT}>The options come from the sheet or the API. Their colours show in the filters and on the areas.</p>
      {filters.map(([id, c]) => (
        <fieldset key={id} className="space-y-1">
          <legend className={LABEL}>
            {c.label}
            {used.has(id) && " · colours the areas"}
          </legend>
          {c.options.map((o) => {
            const own = project.categories.find((x) => x.id === `${id}:${o.value}`)?.color ?? o.color;
            return (
              <label key={o.value} className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input type="color" aria-label={`Colour for ${c.label}: ${o.label}`} value={own ?? DEFAULT_OPTION_COLOUR} onChange={(e) => onChange(recolour(project, id, o.value, e.target.value))} className="h-7 w-8 shrink-0 cursor-pointer rounded border border-hairline" />
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {!own && <span className="text-xs text-ink-48">no colour</span>}
              </label>
            );
          })}
        </fieldset>
      ))}
    </Section>
  );
}
