"use client";

import type { TraceImage } from "@/lib/types";
import { BUTTON, PRIMARY_BUTTON, SEGMENT, SEGMENTED, SEGMENT_ON } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import type { ImageView } from "@/components/organisms/editor/canvas";

type From = "plotting" | "development";

interface Props {
  trace: TraceImage;
  view: ImageView;
  onView: (view: ImageView) => void;
  /** Which picture Detect and Wand read. */
  traceFrom: From;
  onTraceFrom: (from: From) => void;
  onOpacity: (opacity: number) => void;
  generating: boolean;
  onPlace: () => void;
  onGenerate: () => void;
}

/** The bar over the canvas of a scene with a reference image. */
export function ReferenceBar({ trace, view, onView, traceFrom, onTraceFrom, onOpacity, generating, onPlace, onGenerate }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-hairline bg-surface px-3 py-1 text-xs">
          <span className="text-xs font-semibold text-ink">Images</span>
          <div className={SEGMENTED}>
            {(
              [
                ["side", "Side by side"],
                ["development", "Your image"],
                ["plotting", "Reference"],
                ["overlay", "Overlay"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => onView(v)}
                className={view === v ? SEGMENT_ON : SEGMENT}
              >
                {label}
              </button>
            ))}
          </div>
          {view === "overlay" && (
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              Reference opacity
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={trace.opacity ?? 0.5}
                onChange={(e) => onOpacity(Number(e.target.value))}
                className="w-24"
              />
            </label>
          )}
          <label className="flex items-center gap-1.5 whitespace-nowrap">
            Detect / wand read
            <Select
              className="w-auto!"
              value={traceFrom}
              onChange={(v) => onTraceFrom(v as "plotting" | "development")}
              options={[
                { value: "plotting", label: "the reference image" },
                { value: "development", label: "your image" },
              ]}
            />
          </label>
          <button type="button" className={BUTTON} onClick={onPlace}>
            Place reference…
          </button>
          <button type="button" className={PRIMARY_BUTTON} title="Trace every area on the reference in one go" onClick={onGenerate}>
            {generating ? "Generating…" : "Generate from reference…"}
          </button>
    </div>
  );
}
