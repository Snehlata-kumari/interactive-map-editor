"use client";

import { type RefObject, useEffect, useRef } from "react";

/** Share of the video one drag across the whole element turns. */
const SCRUB = 0.6;

/**
 * Viewer: drag sideways on `ref` (while `enabled`, i.e. not zoomed in) and the
 * camera circles the building under the finger, as on the POC site. Sideways
 * moves are taken before the map's own pan; up/down still pans. The click that
 * ends a drag doesn't open a unit.
 */
export function useOrbitDrag(ref: RefObject<HTMLElement | null>, { frames, frame, enabled, onFrame }: {
  frames: number;
  frame: number;
  enabled: boolean;
  onFrame: (frame: number) => void;
}) {
  const live = useRef({ frame, enabled, onFrame });
  useEffect(() => {
    live.current = { frame, enabled, onFrame };
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || frames < 2) return;
    let start: { x: number; y: number; id: number; frame: number } | null = null, moving = false, swallow = false;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !live.current.enabled) return;
      if ((e.target as Element).closest("button, a, input, [role=dialog], [data-no-pan]")) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, frame: live.current.frame };
      moving = false;
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      if (e.pointerType === "mouse" && e.buttons === 0) { start = null; return; }
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moving && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) moving = true;
      if (!moving) return;
      e.stopImmediatePropagation();
      const f = Math.round(start.frame - (dx * frames * SCRUB) / el.clientWidth);
      live.current.onFrame(Math.min(frames - 1, Math.max(0, f)));
    };
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      if (moving) swallow = true;
      moving = false;
    };
    const click = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const on: [string, EventListener][] = [["pointerdown", down as EventListener], ["pointermove", move as EventListener], ["pointerup", up as EventListener], ["pointercancel", up as EventListener], ["click", click as EventListener]];
    for (const [k, f] of on) el.addEventListener(k, f, true);
    return () => {
      for (const [k, f] of on) el.removeEventListener(k, f, true);
    };
  }, [ref, frames]);
}
