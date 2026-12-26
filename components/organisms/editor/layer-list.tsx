"use client";

import { ArrowRight, Layers, Lock, MapPin, Pentagon, Spline } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { shapeColor } from "@/lib/scene-tree";
import type { Project, Scene } from "@/lib/types";
import { useModKey } from "@/lib/use-mod-key";
import { Badge } from "@/components/atoms/badge";
import { BUTTON, INPUT, SECTION_TITLE } from "@/components/atoms/styles";

interface Props {
  project: Project;
  scene: Scene;
  selectedIds: string[];
  onSelect: (id: string, additive: boolean) => void;
  /** Absent when there is nothing to copy or nowhere to copy to. */
  onCopyFloors?: () => void;
}

/** The open scene's shapes, like a design tool's layer list. */
export function LayerList({ project, scene, selectedIds, onSelect, onCopyFloors }: Props) {
  const [query, setQuery] = useState("");
  const mod = useModKey();
  const selected = new Set(selectedIds);
  const shapes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? scene.shapes.filter((s) => `${s.id} ${s.label}`.toLowerCase().includes(q)) : scene.shapes;
  }, [scene.shapes, query]);
  // Picked on the map: bring its row into view.
  const list = useRef<HTMLUListElement>(null);
  const first = selectedIds[0];
  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
  }, [first]);

  return (
    <section aria-label="Layers" className="flex min-h-0 flex-1 flex-col gap-1.5 p-2">
      <h2 className={`flex items-center gap-1.5 px-1 ${SECTION_TITLE}`}>
        Layers <Badge>{scene.shapes.length}</Badge>
      </h2>
      {scene.shapes.length > 8 && (
        <input type="search" aria-label="Search layers by ID or name" className={INPUT} placeholder="Search ID / name…" value={query} onChange={(e) => setQuery(e.target.value)} />
      )}
      <ul ref={list} className="min-h-0 flex-1 overflow-y-auto">
        {shapes.map((s) => {
          const on = selected.has(s.id);
          const Icon = s.kind === "pin" ? MapPin : s.kind === "line" ? Spline : Pentagon;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={(e) => onSelect(s.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                aria-pressed={on}
                title={`${s.id} · Shift or ${mod} click selects several`}
                className={`flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs ${on ? "bg-selected" : "hover:bg-hover"}`}
              >
                <Icon className="size-3.5 shrink-0" style={{ color: shapeColor(project, s) }} aria-label={s.kind} />
                <span className={`max-w-[75%] shrink-0 truncate ${on ? "font-semibold text-action-focus" : "font-medium text-ink"}`}>{s.label || s.id}</span>
                {s.label && s.label !== s.id && <span className="min-w-0 truncate font-mono text-ink-48">{s.id}</span>}
                {s.locked && <Lock className="ml-auto size-3 shrink-0 text-ink-48" aria-label="Locked" />}
                {s.link && <ArrowRight className={`size-3.5 shrink-0 text-action ${s.locked ? "" : "ml-auto"}`} aria-label={`Opens ${s.link}`} />}
              </button>
            </li>
          );
        })}
        {!shapes.length && (
          <li role="status" className="px-2 py-3 text-center text-xs text-ink-48">
            {query ? `No layers match “${query}”.` : "Nothing drawn yet. Press P to draw an area, or W for the wand."}
          </li>
        )}
      </ul>
      {onCopyFloors && (
        <button type="button" className={`${BUTTON} w-full shrink-0`} onClick={onCopyFloors}>
          <Layers className="size-3.5" aria-hidden />
          Copy to other floors…
        </button>
      )}
    </section>
  );
}
