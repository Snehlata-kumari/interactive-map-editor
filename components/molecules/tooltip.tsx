"use client";

import type { ReactNode } from "react";
import { Kbd } from "@/components/atoms/kbd";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/atoms/tooltip";

/**
 * Tooltip for a control: name + optional keyboard shortcut. Shows on hover
 * (after a short delay) and on keyboard focus. Wrap the control; keep its own
 * aria-label.
 */
export function Tip({
  label,
  keys,
  detail,
  side = "bottom",
  align = "center",
  className = "",
  children,
}: {
  label: string;
  keys?: string;
  /** A second, quieter line saying what the control does. */
  detail?: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "center" | "start" | "end";
  /** Extra classes for the wrapper (e.g. `min-w-0` so a long label can truncate). */
  className?: string;
  children: ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={500}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={`inline-flex ${className}`}>{children}</span>
        </TooltipTrigger>
        <TooltipContent side={side} align={align} sideOffset={4} className="z-60 flex items-center gap-2 bg-tile px-2.5 py-1.5 font-medium text-on-fill">
          <span>
            {label}
            {detail && <span className="block max-w-56 font-normal text-on-fill/70">{detail}</span>}
          </span>
          {keys && <Kbd tone="inverse">{keys}</Kbd>}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
