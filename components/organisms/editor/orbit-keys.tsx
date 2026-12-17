"use client";

import { Eye, EyeOff, RotateCw, X } from "lucide-react";
import { BUTTON, LINK_MUTED } from "@/components/atoms/styles";
import { keyState, removeKey, setHidden } from "@/lib/orbit-shapes";
import type { Shape } from "@/lib/types";

const STATE_TEXT = {
  key: "Its outline is drawn on this frame.",
  "hidden-key": "Hidden from this frame on.",
  hidden: "Hidden on this frame (before its first drawn frame, or hidden earlier).",
  between: "Moving between two drawn frames — move it to fix this frame too.",
  held: "Keeps the nearest drawn outline here — move it to fix this frame.",
};

/** A shape on an orbit scene drawn frame by frame (shape.keys): where it
 *  stands on the frame on screen, hide / show it from there, and the frames
 *  it is drawn on (click one to turn there). */
export function OrbitKeys({ shape, frame, onChange, onFrame }: {
  shape: Shape;
  /** The frame on screen. */
  frame: number;
  onChange: (patch: Partial<Shape>) => void;
  onFrame: (frame: number) => void;
}) {
  const keys = shape.keys ?? [];
  const state = keyState(shape.keys, frame);
  const hidden = state === "hidden" || state === "hidden-key";
  const apply = (next: Shape) => onChange({ keys: next.keys, points: next.points });
  return (
    <div className="space-y-2 border-b border-hairline bg-parchment/60 px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
        <RotateCw className="size-3.5 text-ink-48" aria-hidden />
        Frame {frame + 1}
      </span>
      <p className="text-[11px] leading-snug text-ink-48">
        {keys.length ? STATE_TEXT[state] : "Not drawn on any frame yet: it stays put while the building turns. Turn it and move the outline to where the unit is."}
      </p>
      <div className="flex gap-2">
        <button type="button" className={`${BUTTON} flex-1`} onClick={() => apply(setHidden(shape, frame, !hidden))} title={hidden ? "Show it again from this frame" : "Hide it from this frame on, e.g. where it turns out of view"}>
          {hidden ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
          {hidden ? "Show from here" : "Hide from here"}
        </button>
        {(state === "key" || state === "hidden-key") && keys.length > 1 && (
          <button type="button" className={BUTTON} onClick={() => apply(removeKey(shape, frame))} title="Forget this frame's outline: it follows the frames either side">
            <X className="size-3.5" aria-hidden />
            Forget
          </button>
        )}
      </div>
      {keys.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[11px] text-ink-48">Drawn on</span>
          {keys.map((k) => (
            <button
              key={k.frame}
              type="button"
              className={`${LINK_MUTED} ${k.frame === frame ? "text-ink underline" : ""} ${k.points?.length ? "" : "line-through"}`}
              onClick={() => onFrame(k.frame)}
              title={k.points?.length ? `Turn to frame ${k.frame + 1}` : `Hidden from frame ${k.frame + 1} — turn there`}
            >
              {k.frame + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
