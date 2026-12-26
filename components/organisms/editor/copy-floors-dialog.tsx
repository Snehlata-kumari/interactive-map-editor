"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { Layers } from "lucide-react";
import { useMemo, useState } from "react";
import { BUTTON, HINT, INPUT, LABEL, LINK, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { imageUrl } from "@/lib/browser-store";
import { copyToFloor, differentShape, type FloorTarget, floorOf, unitParts } from "@/lib/copy-floors";
import { sceneName } from "@/lib/scene-tree";
import type { Project, Scene, Shape } from "@/lib/types";

interface Props {
  project: Project;
  /** The floor copied from. */
  source: Scene;
  /** Its shapes to copy. */
  shapes: Shape[];
  onCopy: (targets: FloorTarget[], sourceFloor: number | null, prefix: string) => void;
  onClose: () => void;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Pick the floors, check what will change on each, copy. */
export function CopyFloorsDialog({ project, source, shapes, onCopy, onClose }: Props) {
  // Floors that can take the outlines: the same picture first, then by floor number.
  const floors = useMemo(
    () =>
      project.scenes
        .filter((s) => s.id !== source.id && !s.orbit)
        .map((scene) => ({ scene, samePicture: scene.image === source.image, misfit: differentShape(source, scene), floor: floorOf(scene) }))
        .sort((a, b) => Number(b.samePicture) - Number(a.samePicture) || Number(a.floor === null) - Number(b.floor === null)),
    [project.scenes, source],
  );
  const [picked, setPicked] = useState(() => new Set(floors.filter((f) => f.samePicture).map((f) => f.scene.id)));
  /** Floor numbers typed over the ones read from the titles. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [sourceText, setSourceText] = useState(() => String(floorOf(source) ?? ""));
  const [prefix, setPrefix] = useState("");
  const [query, setQuery] = useState("");

  const toNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null);
  const sourceFloor = toNumber(sourceText);
  const numbered = shapes.find((s) => unitParts(s.id, sourceFloor));
  const example = numbered && unitParts(numbered.id, sourceFloor);
  const floorFor = (id: string, read: number | null) => (id in typed ? toNumber(typed[id]) : read);

  const q = query.trim().toLowerCase();
  const shown = floors.filter((f) => !q || `${f.scene.title} ${f.scene.id}`.toLowerCase().includes(q));
  const chosen = floors.filter((f) => picked.has(f.scene.id));
  const results = new Map(chosen.map((f) => [f.scene.id, copyToFloor(shapes, sourceFloor, f.scene, floorFor(f.scene.id, f.floor), prefix.trim())]));
  const total = [...results.values()].reduce((t, r) => ({ updated: t.updated + r.updated.length, added: t.added + r.added.length, unchanged: t.unchanged + r.unchanged.length, skipped: t.skipped + r.skipped.length }), { updated: 0, added: 0, unchanged: 0, skipped: 0 });

  const toggle = (id: string) =>
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allShown = shown.filter((f) => !f.misfit);

  return (
    <DialogShell
      titleId="copy-floors-title"
      icon={Layers}
      title="Copy to other floors"
      subtitle={`${count(shapes.length, "shape")} from ${sceneName(project.scenes, source)}. A unit a floor already has keeps its details; only its outline changes.`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <span role="status" className="text-xs text-ink-48">
            {chosen.length ? `${total.updated} to update, ${total.added} to add${total.unchanged ? `, ${total.unchanged} already match` : ""}${total.skipped ? `, ${total.skipped} skipped` : ""}` : "Tick the floors to copy to."}
          </span>
          <button type="button" className={BUTTON} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!total.updated && !total.added}
            onClick={() => onCopy(chosen.map((f) => ({ sceneId: f.scene.id, floor: floorFor(f.scene.id, f.floor) })), sourceFloor, prefix.trim())}
          >
            Copy to {count(chosen.length, "floor")}
          </button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className={LABEL}>This floor&apos;s number</span>
          <input className={INPUT} inputMode="numeric" value={sourceText} placeholder="e.g. 1" onChange={(e) => setSourceText(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className={LABEL}>New IDs start with</span>
          <input className={INPUT} value={prefix} placeholder="Automatic" onChange={(e) => setPrefix(e.target.value)} />
        </label>
        <p className={`${HINT} sm:col-span-2`}>
          {example && numbered
            ? `IDs follow the floor: ${numbered.id} becomes ${prefix.trim() || example.prefix}2${example.unit}${example.suffix} on floor 2.`
            : "These IDs don't contain the floor number, so they are copied as they are."}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <input type="search" aria-label="Search floors" className={INPUT} placeholder="Search floors…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="button" className={`${LINK} shrink-0`} onClick={() => setPicked(new Set([...picked, ...allShown.map((f) => f.scene.id)]))}>
            Tick all
          </button>
          <button type="button" className={`${LINK} shrink-0`} onClick={() => setPicked(new Set())}>
            Clear
          </button>
        </div>
        <ul className="max-h-72 overflow-y-auto rounded-md border border-hairline">
          {shown.map(({ scene, floor, samePicture, misfit }) => {
            const result = results.get(scene.id);
            const note = result
              ? [
                  `${result.updated.length} updated`,
                  `${result.added.length} added`,
                  result.unchanged.length && `${result.unchanged.length} already match`,
                  result.skipped.length && `${result.skipped.length} skipped`,
                  result.untouched && `${result.untouched} left as they are`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : count(scene.shapes.length, "shape");
            return (
              <li key={scene.id} className="flex items-center gap-2.5 border-b border-hairline px-2 py-1.5 last:border-b-0">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                  <Checkbox checked={picked.has(scene.id)} onCheckedChange={() => toggle(scene.id)} />
                  <span className="h-9 w-12 shrink-0 overflow-hidden rounded-md bg-parchment">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl(scene.image) || undefined} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium">{sceneName(project.scenes, scene)}</span>
                    <span className="block truncate text-xs text-ink-48">
                      {note}
                      {samePicture && " · same picture"}
                      {misfit && <span className="text-warning"> · different picture shape, outlines may not line up</span>}
                    </span>
                  </span>
                </label>
                <label className="flex shrink-0 items-center gap-1.5">
                  <span className={LABEL}>Floor</span>
                  <input
                    className={`${INPUT} !w-12`}
                    inputMode="numeric"
                    value={typed[scene.id] ?? String(floor ?? "")}
                    onChange={(e) => setTyped((t) => ({ ...t, [scene.id]: e.target.value }))}
                  />
                </label>
              </li>
            );
          })}
          {!shown.length && <li className="px-2 py-3 text-center text-xs text-ink-48">No floors to show.</li>}
        </ul>
      </div>
    </DialogShell>
  );
}
