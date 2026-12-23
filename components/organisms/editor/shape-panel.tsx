"use client";

import { ArrowRight, Check, Combine, Layers, MapPin, MousePointer2, Pentagon, Spline, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { categoriesFor } from "@/lib/amenities";
import { isRoute } from "@/lib/routes";
import { sceneName, shapeColor } from "@/lib/scene-tree";
import { useModKey } from "@/lib/use-mod-key";
import { shapePath } from "@/lib/svg-export";
import type { PlotStyle, Project, Scene, Shape } from "@/lib/types";
import { BUTTON, DANGER_BUTTON, INPUT, LABEL, LINK, LINK_MUTED, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { Select } from "@/components/molecules/select";
import { IconPicker } from "./icon-picker";
import { OrbitKeys } from "./orbit-keys";
import { RouteFields } from "./route-fields";
import { UnitData } from "./unit-data";
import { EmptyState } from "@/components/molecules/empty-state";
import { Section } from "@/components/molecules/section";
import { PanelTabs, tabPanelProps } from "@/components/molecules/panel-tabs";

interface Props {
  project: Project;
  scene: Scene;
  /** The selected shapes (one = full form, several = bulk edit). */
  selected: Shape[];
  onSelect: (id: string, additive: boolean) => void;
  /** Applies to every selected shape. */
  onChange: (patch: Partial<Shape>) => void;
  /** Merged into every selected shape's own `style`. */
  onStyle: (patch: Partial<PlotStyle>) => void;
  onRename: (id: string) => void;
  /** Every selected id starting with `from` gets `to` in its place. */
  onReplacePrefix: (from: string, to: string) => void;
  onDelete: () => void;
  /** Turning scenes: the selected shapes as one, shown in turn. */
  onCombine: () => void;
  /** Absent when there is nothing to copy or nowhere to copy to. */
  onCopyFloors?: () => void;
  onClearSelection: () => void;
  /** Orbit scenes: the frame on screen, and turning to another. */
  frame: number;
  onFrame: (frame: number) => void;
  /** A route to the selected place from another. */
  onAddRoute: (fromId: string) => void;
}

/** "Area: 450 m²" lines <-> { Area: "450 m²" } */
const infoToText = (info?: Record<string, string>) =>
  Object.entries(info ?? {})
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
const textToInfo = (text: string) => {
  const info: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) info[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return Object.keys(info).length ? info : undefined;
};

/** The value if every shape has the same one, else "" (mixed). */
const common = <K extends keyof Shape>(shapes: Shape[], key: K) =>
  shapes.every((s) => s[key] === shapes[0][key]) ? (shapes[0][key] ?? "") : "";

/** A style value if every shape has the same one, else undefined (mixed / default). */
const sameStyle = <K extends keyof PlotStyle>(shapes: Shape[], key: K) =>
  shapes.every((s) => s.style?.[key] === shapes[0].style?.[key]) ? shapes[0].style?.[key] : undefined;

/** Right panel: the scene's shape list and the selection's properties. */
export function ShapePanel({ project, scene, selected, onSelect, onChange, onStyle, onRename, onReplacePrefix, onDelete, onCombine, onCopyFloors, onClearSelection, frame, onFrame, onAddRoute }: Props) {
  const [query, setQuery] = useState("");
  const mod = useModKey();
  const selectedIds = new Set(selected.map((s) => s.id));
  const shapes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? scene.shapes.filter((s) => `${s.id} ${s.label}`.toLowerCase().includes(q)) : scene.shapes;
  }, [scene.shapes, query]);
  const single = selected.length === 1 ? selected[0] : null;
  // Selecting something opens the Inspector; clearing the selection goes back to the list.
  const [tab, setTab] = useState<"inspector" | "shapes">("shapes");
  const [hadSelection, setHadSelection] = useState(false);
  if (hadSelection !== selected.length > 0) {
    setHadSelection(selected.length > 0);
    setTab(selected.length > 0 ? "inspector" : "shapes");
  }

  return (
    <aside aria-label="Shapes and inspector" className="flex w-72 shrink-0 flex-col border-l border-hairline bg-surface">
      <PanelTabs
        tabs={[
          { id: "inspector", label: "Inspector" },
          { id: "shapes", label: "Shapes", badge: scene.shapes.length },
        ]}
        value={tab}
        onChange={setTab}
        prefix="shapes"
        label="Shapes panel"
      />
      {tab === "shapes" && (
      <div {...tabPanelProps("shapes", "shapes")} className="animate-fade flex min-h-0 flex-1 flex-col gap-2 p-3">
        <input type="search" aria-label="Search shapes by id or label" className={INPUT} placeholder="Search id / label…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {query && !shapes.length && scene.shapes.length > 0 && (
            <li role="status" className="px-2 py-3 text-center text-[12px] text-ink-48">
              No shapes match “{query}”.
            </li>
          )}
          {shapes.map((s) => {
            const on = selectedIds.has(s.id);
            const Icon = s.kind === "pin" ? MapPin : s.kind === "line" ? Spline : Pentagon;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={(e) => onSelect(s.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                  aria-pressed={on}
                  className={`flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-xs ${on ? "bg-selected shadow-[inset_0_0_0_1px_rgba(8,114,201,0.35)]" : "hover:bg-black/5"}`}
                >
                  <Icon className="size-3.5 shrink-0" style={{ color: shapeColor(project, s) }} aria-label={s.kind} />
                  <span className={`max-w-[75%] shrink-0 truncate font-mono text-[12px] ${on ? "font-semibold text-action-focus" : "font-medium text-ink"}`}>{s.id}</span>
                  {s.label !== s.id && <span className="min-w-0 truncate text-ink-48">{s.label}</span>}
                  {s.link && <ArrowRight className="ml-auto size-3.5 shrink-0 text-action" aria-label={`Opens ${s.link}`} />}
                </button>
              </li>
            );
          })}
          {scene.shapes.length === 0 && (
            <li>
              <EmptyState icon={Pentagon} title="No shapes yet">
                Draw an area with the Polygon tool (P) or the Wand (W), or let Auto-detect (D) find them.
              </EmptyState>
            </li>
          )}
        </ul>
        {onCopyFloors && (
          <button type="button" className={`${BUTTON} w-full shrink-0`} onClick={onCopyFloors}>
            <Layers className="size-3.5" aria-hidden />
            Copy to other floors…
          </button>
        )}
        <p className="text-[12px] text-ink-48">Shift or {mod} click selects several · {mod} K searches everything</p>
      </div>
      )}

      {tab === "inspector" && selected.length === 0 && (
        <div {...tabPanelProps("shapes", "inspector")}>
          <EmptyState icon={MousePointer2} title="Nothing selected">
            Click a shape on the map, or pick one from the Shapes tab, to edit its ID, label, colour and link.
          </EmptyState>
        </div>
      )}

      {tab === "inspector" && selected.length > 0 && (
        <div key={single?.id ?? "multi"} {...tabPanelProps("shapes", "inspector")} className="animate-fade min-h-0 flex-1 overflow-y-auto pb-6">
          <div className="flex h-11 items-center justify-between border-b border-hairline px-3">
            <h2 className="text-xs font-semibold">
              {single ? <><span className="capitalize">{single.kind}</span> · {single.points.length} {single.points.length === 1 ? "point" : "points"}</> : `${selected.length} shapes selected`}
            </h2>
            <button type="button" className={LINK_MUTED} onClick={onClearSelection}>
              Deselect
            </button>
          </div>
          {onCopyFloors && (
            <div className="border-b border-hairline px-3 py-2.5">
              <button type="button" className={`${BUTTON} w-full`} onClick={onCopyFloors}>
                <Layers className="size-3.5" aria-hidden />
                Copy to other floors…
              </button>
            </div>
          )}
          {single && scene.orbit && !(single.slot && scene.orbit.tower) && (
            <OrbitKeys shape={single} frame={frame} onChange={onChange} onFrame={onFrame} />
          )}
          {!single && scene.orbit && (
            <div className="space-y-2 border-b border-hairline bg-parchment/60 px-3 py-2.5">
              <p className="text-[12px] leading-snug text-ink-48">
                Drawn the same unit as a new shape on each stretch of frames? Combine them into one shape that moves round the building. The one shown first keeps its ID and details; the others are removed.
              </p>
              <button type="button" className={`${BUTTON} w-full`} onClick={onCombine}>
                <Combine className="size-3.5" aria-hidden />
                Combine into one turning shape
              </button>
            </div>
          )}
          {single?.slot && scene.orbit?.tower && (
            <p className="border-b border-hairline bg-parchment/60 px-3 py-2 text-[12px] leading-snug text-ink-48">
              On the turning building: floor {single.slot.floor}
              {scene.orbit.tower.shape === "faces" ? `, ${single.slot.from}–${single.slot.to} across the faces` : `, ${single.slot.from}°–${single.slot.to}° round it`}. Its outline is placed on every frame, so editing its points has no effect.
            </p>
          )}

          <Section title="Identity">
          {single && (
            <>
              <Field label="ID" placeholder="e.g. V6-050" value={single.id} onCommit={(id) => onRename(id.trim())} hint="Unique in the scene. Or use the Number tool (N)." help="The place’s ID. Your CRM or Contentful data is matched to the map by this, so don’t change it once data exists." />
              <Field label="Label" help="The name visitors see when they hover or click this place." placeholder="Name visitors see" value={single.label} onCommit={(label) => onChange({ label })} />
            </>
          )}

          <label className={ROW}>
            <LabelTip label="Category" help="Groups places of one kind. The category gives the colour and the legend entry." />
            <Select
              value={(common(selected, "category") as string) ?? ""}
              onChange={(v) => onChange({ category: v || undefined })}
              options={[
                { value: "", label: single || common(selected, "category") ? "— none —" : "— mixed —" },
                ...categoriesFor(project, selected.map((s) => s.kind)).map((c) => ({ value: c.id, label: c.label })),
              ]}
            />
          </label>

          </Section>

          {single && !scene.orbit && <RouteFields project={project} scene={scene} shape={single} onChange={onChange} onAdd={onAddRoute} onSelect={(id) => onSelect(id, false)} />}

          {single && <UnitData key={`${scene.id}/${single.id}`} project={project} scene={scene} shape={single} onChange={onChange} />}

          <Section title="Appearance">
          {/* The POC site colours pins by their group. */}
          {!(project.contract && selected.every((s) => s.kind === "pin")) && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={selected.every((s) => !!s.color)} onChange={(e) => onChange({ color: e.target.checked ? shapeColor(project, selected[0]) : undefined })} />
              Own colour
            </label>
            {selected[0].color && (
              <input type="color" aria-label="Shape colour" value={selected[0].color} onChange={(e) => onChange({ color: e.target.value })} className="h-7 w-10 cursor-pointer rounded border border-hairline" />
            )}
          </div>
          )}

          {selected.every((s) => s.kind === "pin") && (
            <PinIconField project={project} selected={selected} onChange={onChange} />
          )}

          {selected.some((s) => s.kind !== "pin" && !isRoute(s)) && (
            <div className="space-y-1.5">
              <label className={ROW}>
                <LabelTip label={selected.every((s) => s.kind === "line") ? "Line width" : "Outline"} help="Thickness of the edge in screen pixels. Leave empty to use the project’s default." />
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={0.5}
                  className={INPUT}
                  value={sameStyle(selected, "strokeWidth") ?? ""}
                  placeholder={selected.every((s) => s.kind === "line") ? "4 px (default)" : "1.25 px (default)"}
                  onChange={(e) => onStyle({ strokeWidth: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })}
                />
              </label>
              <label className="flex items-start gap-1.5 text-xs" title="Off: the same width at every zoom. On: the width above is the one at the starting view; zooming in makes it thicker, zooming out thinner.">
                <input type="checkbox" className="mt-1" checked={selected.every((s) => s.style?.scaleWithZoom)} onChange={(e) => onStyle({ scaleWithZoom: e.target.checked || undefined })} />
                <span>
                  Grows with zoom <span className="text-xs text-ink-48">— thicker when zoomed in, like a real road</span>
                </span>
              </label>
            </div>
          )}

          </Section>

          <Section title="Link & content">
          <label className={ROW}>
            <LabelTip label="Opens scene" help="Clicking this place takes visitors to another picture, such as a zoomed-in plan of it." />
            <Select
              value={(common(selected, "link") as string) ?? ""}
              onChange={(v) => onChange({ link: v || undefined })}
              options={[
                { value: "", label: single || common(selected, "link") ? "— none —" : "— mixed —" },
                ...project.scenes.filter((s) => s.id !== scene.id).map((s) => ({ value: s.id, label: sceneName(project.scenes, s) })),
              ]}
            />
          </label>

          {single && single.kind !== "pin" && <SvgPath scene={scene} shape={single} />}

          {single && (
            <>
              <Field label="Description" help="Text on the details card visitors see after clicking this place." placeholder="A few lines for the details card" multiline value={single.description ?? ""} onCommit={(v) => onChange({ description: v || undefined })} />
              <Field
                label="Details"
                help="Facts shown as a table on the details card, such as Area or Bedrooms."
                multiline
                value={infoToText(single.info)}
                onCommit={(v) => onChange({ info: textToInfo(v) })}
                placeholder={"Area: 450 m²\nBedrooms: 4"}
                hint="One “Key: Value” per line — shown as a table on the card."
              />
              <Field label="Image" help="A photo shown at the top of the details card." value={single.image ?? ""} onCommit={(v) => onChange({ image: v || undefined })} placeholder="/scenes/photo.webp or https://…" />
              <Field label="External link" help="A web address for a button on the card, such as a brochure or booking page." value={single.url ?? ""} onCommit={(v) => onChange({ url: v || undefined })} placeholder="https://… (brochure, booking)" />
            </>
          )}

          </Section>

          <Section title="Advanced" defaultOpen={false}>
          <PrefixField key={selected.map((s) => s.id).join(",")} selected={selected} onReplace={onReplacePrefix} />

          <label className="flex items-center gap-1.5 text-xs">
            <input type="checkbox" checked={selected.every((s) => s.hidden)} onChange={(e) => onChange({ hidden: e.target.checked || undefined })} />
            Hidden in viewer
          </label>

          <button type="button" className={`${DANGER_BUTTON} w-full`} onClick={onDelete}>
            <Trash2 className="size-3.5" aria-hidden />
            Delete {single ? "shape" : `${selected.length} shapes`}
          </button>
          </Section>
        </div>
      )}
    </aside>
  );
}

/** The selected ids' common start, up to its last "-" (MT12-V5-001, MT12-V6-002 → "MT12-"). */
function commonPrefix(ids: string[]) {
  let p = ids[0] ?? "";
  for (const id of ids) while (!id.startsWith(p)) p = p.slice(0, -1);
  return p.includes("-") ? p.slice(0, p.lastIndexOf("-") + 1) : p;
}

/** "Replace prefix": MT12-… → MT11-… on the selected ids, numbers kept. */
function PrefixField({ selected, onReplace }: { selected: Shape[]; onReplace: (from: string, to: string) => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(() => commonPrefix(selected.map((s) => s.id)));
  const [to, setTo] = useState("");
  const matching = selected.filter((s) => from && s.id.startsWith(from));
  if (!open) {
    return (
      <button type="button" className={LINK_MUTED} onClick={() => setOpen(true)}>
        Replace id prefix…
      </button>
    );
  }
  return (
    <div className="space-y-1.5 rounded-md border border-hairline p-2">
      <span className={LABEL}>Replace id prefix</span>
      <div className="flex items-center gap-1.5">
        <input className={`${INPUT} font-mono`} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="MT12-" aria-label="Prefix to replace" />
        <ArrowRight className="size-3.5 text-ink-48" aria-hidden />
        <input className={`${INPUT} font-mono`} value={to} onChange={(e) => setTo(e.target.value)} placeholder="MT11-" aria-label="New prefix" />
      </div>
      <p className="text-xs text-ink-48">
        {matching.length
          ? `${matching.length} of ${selected.length} selected: ${matching[0].id} → ${to + matching[0].id.slice(from.length)}${matching.length > 1 ? "…" : ""}`
          : `None of the selected ids start with “${from}”.`}{" "}
        The id is the hotspot ID — CRM / Contentful data joins on it.
      </p>
      <div className="flex gap-1.5">
        <button type="button" className={`${BUTTON} h-7 text-xs`} disabled={!matching.length || from === to} onClick={() => onReplace(from, to)}>
          Rename {matching.length}
        </button>
        <button type="button" className={`${BUTTON} h-7 text-xs`} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Pins: their icon — a built-in symbol, your own image, or the category's (the default). */
function PinIconField({ project, selected, onChange }: { project: Project; selected: Shape[]; onChange: (patch: Partial<Shape>) => void }) {
  const [error, setError] = useState<string | null>(null);
  const own = selected.every((s) => s.icon === selected[0].icon) ? selected[0].icon : undefined;
  const fromCategory = project.categories.find((c) => c.id === selected[0].category)?.icon;
  return (
    <div className="space-y-1">
      <span className={LABEL}>Icon</span>
      <div className="flex items-center gap-2">
        <IconPicker
          value={own ?? fromCategory}
          color={shapeColor(project, selected[0])}
          onChange={(icon) => onChange({ icon })}
          onStatus={(message, isError) => setError(isError ? message : null)}
        />
        <p className="text-xs text-ink-48">
          {own ? "This pin's own icon." : fromCategory ? "From its category — change it there for every pin of this type." : "No icon: the pin shows its name. Pick a built-in symbol or upload one."}
        </p>
      </div>
      {own && fromCategory && (
        <button type="button" className={LINK_MUTED} onClick={() => onChange({ icon: undefined })}>
          use the category&apos;s icon
        </button>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** The selected area's outline, ready to paste: SVG path data in the image's pixels, and its points in percent. */
function SvgPath({ scene, shape }: { scene: Scene; shape: Shape }) {
  const [copied, setCopied] = useState<string | null>(null);
  const d = shapePath(scene, shape);
  const points = JSON.stringify(shape.points);
  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied("select the text and copy it");
    }
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className={LABEL}>SVG path</span>
        <span className="flex gap-2 text-xs">
          <button type="button" className={LINK} onClick={() => copy("path", d)}>
            {copied === "path" ? <><Check className="inline size-3.5" aria-hidden /> Copied</> : "Copy path"}
          </button>
          <button type="button" className={LINK} onClick={() => copy("points", points)}>
            {copied === "points" ? <><Check className="inline size-3.5" aria-hidden /> Copied</> : "Copy points (%)"}
          </button>
        </span>
      </div>
      <textarea readOnly value={d} onFocus={(e) => e.currentTarget.select()} className="h-16 w-full resize-none rounded-md border border-hairline bg-parchment p-1.5 font-mono text-[12px] text-ink-80" />
      <p className="text-[12px] text-ink-48">
        In the pixels of the image ({scene.width}×{scene.height}) · {shape.points.length} points{copied && !["path", "points"].includes(copied) ? ` · ${copied}` : ""}
      </p>
    </div>
  );
}
