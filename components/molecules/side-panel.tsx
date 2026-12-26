"use client";

import { useState, type ReactNode } from "react";
import { useStored } from "@/lib/use-stored";

/**
 * A panel beside the canvas whose width the user can change: drag its inner
 * edge, or focus it and use the arrow keys; double-click for the usual width.
 */
export function SidePanel({ side, open, name, label, width, min, max, children }: {
  side: "left" | "right";
  open: boolean;
  /** Under which the width is remembered. */
  name: string;
  label: string;
  width: number;
  min: number;
  max: number;
  children: ReactNode;
}) {
  const [stored, store] = useStored(`editor-width-${name}`);
  const [dragged, setDragged] = useState<number | null>(null);
  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)));
  const current = dragged ?? clamp(Number(stored) || width);
  // Never so wide that a small window loses its canvas.
  const size = `min(${current}px, 40vw)`;
  const grow = side === "left" ? 1 : -1;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    const from = e.clientX;
    let latest = current;
    handle.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => setDragged((latest = clamp(current + (m.clientX - from) * grow)));
    const done = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("lostpointercapture", done);
      if (latest !== current) store(String(latest));
      setDragged(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", done);
  };

  return (
    <div className={`relative shrink-0 ${dragged === null ? "transition-[width] duration-300 ease-out-soft" : ""}`} style={{ width: open ? size : 0 }} inert={!open}>
      <div className="h-full w-full overflow-hidden">
        <div className="flex h-full" style={{ width: size }}>
          {children}
        </div>
      </div>
      {open && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={`Width of ${label}`}
          aria-valuenow={current}
          aria-valuemin={min}
          aria-valuemax={max}
          onPointerDown={onPointerDown}
          onDoubleClick={() => store(null)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation(); // not also nudge the selected shapes
            store(String(clamp(current + (e.key === "ArrowRight" ? 16 : -16) * grow)));
          }}
          className={`absolute inset-y-0 z-20 w-1.5 cursor-col-resize touch-none outline-none hover:bg-action/40 focus-visible:bg-action ${side === "left" ? "-right-[3px]" : "-left-[3px]"} ${dragged === null ? "" : "bg-action/40"}`}
        />
      )}
    </div>
  );
}
