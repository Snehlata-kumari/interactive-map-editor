"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { HINT, LABEL } from "@/components/atoms/styles";
import { Section } from "@/components/molecules/section";
import type { Project, Scene } from "@/lib/types";

/** Scene settings: the filters visitors get on the open scene (POC site). Offers
 *  what its areas have data for. */
export function SceneFiltersSection({ project, scene, onChange }: { project: Project; scene: Scene; onChange: (project: Project) => void }) {
  const areas = scene.shapes.filter((s) => s.kind === "polygon");
  // The editor's own projects have one filter, by category (toPreviewContract).
  const own = !project.contract;
  const now = scene.filters ?? (own ? { categories: ["category"], search: true } : {});
  const has = (id: string) => scene.colorBy === id || areas.some((s) => s.data?.categories?.[id] !== undefined);
  const categories = own
    ? areas.some((s) => s.category) ? [{ id: "category", label: "Category" }] : []
    : Object.entries(project.contract?.categories ?? {}).filter(([id]) => now.categories?.includes(id) || has(id)).map(([id, c]) => ({ id, label: c.label }));
  const ranges = Object.entries(project.contract?.values ?? {})
    .filter(([id]) => now.ranges?.includes(id) || areas.some((s) => s.data?.values?.[id] !== undefined))
    .map(([id, v]) => ({ id, label: v.label }));
  const write = (patch: Scene["filters"]) => onChange({ ...project, scenes: project.scenes.map((s) => (s.id === scene.id ? { ...s, filters: { ...now, ...patch } } : s)) });
  const row = (kind: "categories" | "ranges", { id, label }: { id: string; label: string }) => (
    <label key={id} className="flex cursor-pointer items-center gap-1.5 text-xs">
      <Checkbox
        checked={!!now[kind]?.includes(id)}
        onCheckedChange={(isOn) => write({ [kind]: isOn === true ? [...(now[kind] ?? []), id] : now[kind]?.filter((x) => x !== id) })}
      />
      {label}
    </label>
  );
  return (
    <Section title="Filters (POC site)">
      {categories.length + ranges.length === 0 ? (
        <p className={HINT}>{own ? "Give areas a category (Inspector) and visitors can filter by it." : "The areas here have no data to filter by yet. Add it in the Inspector or from a sheet (Import)."}</p>
      ) : (
        <>
          {categories.length > 0 && <fieldset className="space-y-1"><legend className={LABEL}>Tick boxes</legend>{categories.map((c) => row("categories", c))}</fieldset>}
          {ranges.length > 0 && <fieldset className="space-y-1"><legend className={LABEL}>Sliders</legend>{ranges.map((v) => row("ranges", v))}</fieldset>}
          <label className="flex cursor-pointer items-center gap-1.5 text-xs">
            <Checkbox checked={!!now.search} onCheckedChange={(isOn) => write({ search: isOn === true })} />
            Search box
          </label>
          <p className={HINT}>Untick everything for no filter panel. Its side is in Project → Layout; pins have their own Show / hide bar.</p>
        </>
      )}
    </Section>
  );
}
