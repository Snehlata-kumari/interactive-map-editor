"use client";

import { Switch } from "@/components/atoms/switch";

/** An on/off switch with its label (children) before it; clicking either turns it. */
export function Toggle({ checked, onChange, children, className = "" }: { checked: boolean; onChange: (v: boolean) => void; children?: React.ReactNode; className?: string }) {
  return (
    <label className={`flex h-7 shrink-0 cursor-pointer items-center gap-2 rounded-md px-2 text-xs font-medium hover:bg-hover ${className}`}>
      {children}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
