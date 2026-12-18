"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { SURFACE } from "@/components/atoms/styles";

/** One row of a Menu. */
export const MENU_ITEM =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs text-ink hover:bg-black/5 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";

/**
 * A button that opens a list of actions. Closes after a choice, on Escape and
 * on a click outside. Put buttons / file labels with `MENU_ITEM` inside.
 */
export function Menu({ label, trigger, triggerClass, width = "w-72", align = "right", children }: {
  /** What the menu is, for screen readers when the trigger is icon-only. */
  label: string;
  trigger: React.ReactNode;
  triggerClass: string;
  width?: string;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");

  useEffect(() => {
    const outside = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  return (
    <details
      ref={ref}
      className="relative shrink-0"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !ref.current?.open) return;
        e.preventDefault(); // not also "clear the selection"
        e.stopPropagation();
        close();
        ref.current.querySelector("summary")?.focus();
      }}
    >
      <summary aria-label={label} className={`${triggerClass} list-none`}>
        {trigger}
        <ChevronDown className="size-3.5 text-ink-48" aria-hidden />
      </summary>
      <div
        className={`animate-fade absolute z-30 mt-1.5 p-1 ${align === "right" ? "right-0" : "left-0"} ${width} ${SURFACE}`}
        onClick={(e) => (e.target as HTMLElement).closest("button") && close()}
        onChange={close}
      >
        {children}
      </div>
    </details>
  );
}
