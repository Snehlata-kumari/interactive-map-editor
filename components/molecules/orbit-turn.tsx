"use client";

import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import { ICON_BUTTON, SURFACE } from "@/components/atoms/styles";

/** How far one press of an arrow turns the building, as a share of the video. */
const STEP = 1 / 12;

/** Turn an orbit scene's building: arrows and a slider over the video's
 *  frames, with ticks on `marks` (editor: frames the selected shape is drawn on). */
export function OrbitTurn({ frame, frames, onFrame, marks, className = "" }: {
  frame: number;
  frames: number;
  onFrame: (frame: number) => void;
  marks?: number[];
  className?: string;
}) {
  const step = Math.max(1, Math.round(frames * STEP));
  const to = (f: number) => onFrame(Math.min(frames - 1, Math.max(0, f)));
  return (
    <div className={`${SURFACE} pointer-events-auto flex items-center gap-1 px-1.5 py-1 ${className}`} data-no-pan>
      <RotateCw className="ml-1 size-3.5 shrink-0 text-ink-48" aria-hidden />
      <span className="mr-1 text-xs font-medium whitespace-nowrap text-ink">Turn building</span>
      <button type="button" className={ICON_BUTTON} aria-label="Turn left" disabled={frame <= 0} onClick={() => to(frame - step)}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span className="relative flex">
      <input
        type="range"
        min={0}
        max={frames - 1}
        value={frame}
        onChange={(e) => to(+e.target.value)}
        aria-label="Turn the building"
        aria-valuetext={`Frame ${frame + 1} of ${frames}`}
        className="w-40 cursor-pointer accent-action"
      />
      {/* The thumb's centre runs from 8px in to 8px from the end. */}
      {marks?.map((m) => (
        <span
          key={m}
          aria-hidden
          className="pointer-events-none absolute -top-1 h-1.5 w-0.5 -translate-x-1/2 rounded-full bg-action"
          style={{ left: `calc(8px + (100% - 16px) * ${m / Math.max(1, frames - 1)})` }}
        />
      ))}
      </span>
      <button type="button" className={ICON_BUTTON} aria-label="Turn right" disabled={frame >= frames - 1} onClick={() => to(frame + step)}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}
