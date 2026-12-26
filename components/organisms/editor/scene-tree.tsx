"use client";

import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { imageUrl } from "@/lib/browser-store";
import { ancestry, sceneTree } from "@/lib/scene-tree";
import type { Project } from "@/lib/types";
import { INPUT } from "@/components/atoms/styles";

/** Every scene, nested under the one that links to it. */
export function SceneTree({ project, sceneId, onSelect }: { project: Project; sceneId?: string; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState("");
  // Branches the user opened or closed; otherwise open down to the current scene.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const rows = useMemo(() => sceneTree(project), [project]);
  const path = new Set(ancestry(project, sceneId ?? "").map((s) => s.id));
  const isOpen = (id: string, depth: number) => toggled[id] ?? (depth === 0 || (path.has(id) && id !== sceneId));
  const repeated = new Set(project.scenes.map((s) => s.title).filter((t, i, all) => all.indexOf(t) !== i));

  const wanted = query.trim().toLowerCase();
  let hiddenBelow = Infinity;
  const listed = wanted
    ? rows.filter((r) => `${r.scene.title} ${r.scene.id}`.toLowerCase().includes(wanted))
    : rows.filter((r) => {
        if (r.depth > hiddenBelow) return false;
        hiddenBelow = r.children && !isOpen(r.scene.id, r.depth) ? r.depth : Infinity;
        return true;
      });

  return (
    <div className="flex min-h-0 flex-[1.3] flex-col gap-1.5 p-2">
      {project.scenes.length > 8 && (
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search scenes…" aria-label="Search scenes" autoComplete="off" spellCheck={false} className={INPUT} />
      )}
      {wanted && (
        <p role="status" className="px-1 text-xs text-ink-48">
          {listed.length ? `${listed.length} of ${project.scenes.length} scenes` : "No scenes match"}
        </p>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {listed.map(({ scene: s, depth, children }) => {
          const on = s.id === sceneId;
          const open = isOpen(s.id, depth);
          return (
            <li key={s.id} className={`flex items-center rounded-md ${on ? "bg-selected" : "hover:bg-hover"}`} style={{ paddingLeft: wanted ? 0 : depth * 12 }}>
              {children && !wanted ? (
                <button
                  type="button"
                  onClick={() => setToggled((t) => ({ ...t, [s.id]: !open }))}
                  aria-expanded={open}
                  aria-label={`Scenes inside ${s.title}`}
                  className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-ink-48 hover:text-ink"
                >
                  <ChevronRight className={`size-3.5 transition-transform duration-150 ${open ? "rotate-90" : ""}`} aria-hidden />
                </button>
              ) : (
                <span className="size-5 shrink-0" />
              )}
              <button type="button" onClick={() => onSelect(s.id)} aria-current={on ? "true" : undefined} title={`${s.title} (${s.id}) · ${s.shapes.length} shapes`} className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 pr-2 text-left">
                <span className="h-6 w-8 shrink-0 overflow-hidden rounded bg-parchment">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(s.image) || undefined} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                </span>
                <span className={`min-w-0 flex-1 truncate text-xs ${on ? "font-semibold text-action-focus" : "font-medium text-ink"}`}>
                  {s.title}
                  {repeated.has(s.title) && <span className="font-normal text-ink-48"> {s.id}</span>}
                </span>
                {s.id === project.startScene && <span className="shrink-0 text-xs text-ink-48">Start</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
