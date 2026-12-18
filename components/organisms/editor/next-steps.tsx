"use client";

import { Check, ChevronDown, ListChecks, X } from "lucide-react";
import { useState } from "react";
import { PRIMARY_BUTTON, SURFACE } from "@/components/atoms/styles";
import { type NextStep, type StepTarget } from "@/lib/next-steps";

/**
 * A small checklist over the canvas: the steps of making a map, ticked as the
 * project shows them done, with a button that starts the current one.
 * Shows just the current step to stay small; "All steps" lists them all.
 * Collapses to a pill; "Hide" puts it away until Help → What next?
 */
export function NextSteps({ steps, onStep, onHide }: { steps: NextStep[]; onStep: (to: StepTarget) => void; onHide: () => void }) {
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(false);
  const doneCount = steps.filter((s) => s.done).length;
  const current = steps.find((s) => !s.done);
  const header = (
    <span className="flex items-center gap-2 text-xs font-semibold">
      <ListChecks className="size-4" aria-hidden />
      What next?
      <span className="font-normal text-ink-48 tabular-nums">
        {doneCount} of {steps.length}
      </span>
    </span>
  );
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${SURFACE} absolute top-3 left-3 z-10 hidden h-8 cursor-pointer items-center px-3 sm:flex hover:bg-parchment`}>
        {header}
      </button>
    );
  }
  return (
    <section aria-label="What to do next" className={`${SURFACE} animate-fade absolute top-3 left-3 z-10 hidden w-64 sm:block`}>
      <div className="flex items-center justify-between px-3 pt-2.5">
        {header}
        <span className="flex gap-0.5">
          <button type="button" onClick={() => setOpen(false)} aria-label="Collapse" className="flex size-6 cursor-pointer items-center justify-center rounded-md text-ink-48 hover:bg-black/5">
            <ChevronDown className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={onHide} aria-label="Hide this list" className="flex size-6 cursor-pointer items-center justify-center rounded-md text-ink-48 hover:bg-black/5">
            <X className="size-4" aria-hidden />
          </button>
        </span>
      </div>
      <div className="mx-3 mt-2 h-1 overflow-hidden rounded-full bg-parchment" aria-hidden>
        <div className="h-full bg-action transition-[width] duration-300" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="space-y-1 p-2">
        {!all && !current && <li className="px-2 py-1.5 text-xs text-ink-48">All done — your map is ready.</li>}
        {steps.map((s) => {
          const isCurrent = s === current;
          if (!all && !isCurrent) return null;
          return (
            <li key={s.id} className={`rounded-lg px-2 py-1.5 ${isCurrent ? "bg-parchment" : ""}`}>
              <div className="flex items-center gap-2 text-xs">
                <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${s.done ? "border-action bg-action text-white" : "border-hairline-strong"}`}>
                  {s.done && <Check className="size-3" aria-hidden />}
                </span>
                <span className={s.done ? "text-ink-48 line-through" : "font-medium text-ink"}>{s.title}</span>
              </div>
              {isCurrent && (
                <div className="mt-1 space-y-1.5 pl-6">
                  <p className="text-[12px] leading-snug text-ink-48">{s.text}</p>
                  <button type="button" className={PRIMARY_BUTTON} onClick={() => onStep(s.to)}>
                    {s.action}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mx-3 mb-2 cursor-pointer text-[12px] text-ink-48 underline-offset-2 hover:underline">
        {all ? "Show only the next step" : "Show all steps"}
      </button>
    </section>
  );
}
