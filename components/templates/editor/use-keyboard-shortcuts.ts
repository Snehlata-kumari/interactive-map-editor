"use client";

import { useEffect, useRef } from "react";
import { outlineAt } from "@/lib/orbit-shapes";
import type { Point, Project, Scene, Shape } from "@/lib/types";
import type { Tool } from "@/components/organisms/editor/canvas";
import { TOOLS } from "@/components/organisms/editor/floating-tools";

interface Keys {
  save: () => unknown;
  selectedIds: string[];
  scene?: Scene;
  updateScene: (fn: (scene: Scene) => Scene) => void;
  /** A shape with new points (lib/orbit-shapes.ts on turning scenes). */
  reshape: (shape: Shape, points: Point[]) => Shape;
  /** Turning scenes: the frame on screen. */
  frame: number;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copy: () => void;
  paste: () => void;
  canPaste: boolean;
  history: { undo: () => void; redo: () => void; value: Project };
  openSearch: () => void;
  select: (ids: string[]) => void;
  clearDetection: () => void;
  setTool: (tool: Tool) => void;
  showShortcuts: () => void;
  toggleLeft: () => void;
  toggleRight: () => void;
}

/** The editor's keyboard shortcuts. Listens once; reads the latest handlers. */
export function useKeyboardShortcuts(current: Keys) {
  const keys = useRef(current);
  useEffect(() => {
    keys.current = current;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Search opens from anywhere, a text field included — but not over another dialog.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector('[role="dialog"]')) keys.current.openSearch();
        return;
      }
      if (e.defaultPrevented || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      const s = keys.current;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") s.save();
      else if (mod && key === "z" && !e.shiftKey) s.history.undo();
      else if (mod && (key === "y" || (key === "z" && e.shiftKey))) s.history.redo();
      else if (mod && key === "a") s.select(s.scene?.shapes.map((sh) => sh.id) ?? []);
      else if (mod && key === "d" && s.selectedIds.length) s.duplicateSelected();
      // Text picked on the page is still the browser's to copy.
      else if (mod && key === "c" && s.selectedIds.length && !window.getSelection()?.toString()) s.copy();
      else if (mod && key === "v" && s.canPaste) s.paste();
      else if (mod) return;
      else if (key === "?") s.showShortcuts();
      else if (key === "[") s.toggleLeft();
      else if (key === "]") s.toggleRight();
      else if ((key === "delete" || key === "backspace") && s.selectedIds.length) s.deleteSelected();
      else if (key === "escape") {
        s.select([]);
        s.clearDetection();
      } else if (key.startsWith("arrow") && s.selectedIds.length) {
        const step = e.shiftKey ? 1 : 0.1;
        const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        s.updateScene((sc) => ({
          ...sc,
          shapes: sc.shapes.map((sh) => {
            if (!s.selectedIds.includes(sh.id)) return sh;
            // On a turning scene, the outline on screen (hidden there = left alone).
            const shown = sc.orbit && sh.keys?.length ? outlineAt(sh.keys, s.frame) : sh.points;
            return shown && !sh.locked ? s.reshape(sh, shown.map(([x, y]) => [Math.round((x + dx) * 100) / 100, Math.round((y + dy) * 100) / 100])) : sh;
          }),
        }));
      } else {
        const t = TOOLS.find((t) => t.key.toLowerCase() === key);
        if (!t) return;
        s.setTool(t.id);
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
