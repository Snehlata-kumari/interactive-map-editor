"use client";

import { Select as Root, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/atoms/select";
import { INPUT } from "@/components/atoms/styles";

export type SelectOption = { value: string; label: string };

/** Radix keeps "" for "nothing chosen", but "" is a real option here ("None"). */
const EMPTY = "__empty";
const toItem = (v: string) => v || EMPTY;

/** The app's dropdown: shadcn/ui's Select with a list of options. */
export function Select({
  value,
  options,
  onChange,
  disabled,
  className = "",
  placeholder = "Select…",
  "aria-label": ariaLabel,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const isKnown = options.some((o) => o.value === value);
  return (
    <Root value={isKnown ? toItem(value) : ""} onValueChange={(v) => onChange(v === EMPTY ? "" : v)} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel} className={`${INPUT} cursor-pointer justify-between gap-1 py-0 shadow-none data-[size=default]:h-7 ${className}`}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="apple-ui z-[100] max-h-72 max-w-80">
        {options.map((o) => (
          <SelectItem key={o.value} value={toItem(o.value)} className="cursor-pointer text-xs">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Root>
  );
}
