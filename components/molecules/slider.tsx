"use client";

import { Slider as Range } from "@/components/atoms/slider";

/** Label on the left, slider in the middle, value on the right. */
export function Slider(props: { label: string; min: number; max: number; step?: number; value: number; format?: (v: number) => string; onChange: (v: number) => void }) {
  const shown = props.format ? props.format(props.value) : String(props.value);
  return (
    <div className="grid grid-cols-[108px_minmax(0,1fr)_36px] items-center gap-2">
      <span className="truncate text-[12px] font-medium text-ink-48" title={props.label}>
        {props.label}
      </span>
      <Range aria-label={props.label} aria-valuetext={shown} min={props.min} max={props.max} step={props.step ?? 1} value={[props.value]} onValueChange={([v]) => props.onChange(v)} />
      <span className="text-right text-[12px] font-medium text-ink tabular-nums">{shown}</span>
    </div>
  );
}
