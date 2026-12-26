"use client";

import { useState, type ReactNode } from "react";

/**
 * The one way to delete something that needs a second thought: the first click
 * only arms it and spells out what will go, the second does it. Clicking
 * elsewhere, tabbing away or Escape backs out. Icon-only unless given a
 * `className` (a button recipe) and text as children.
 */
export function ConfirmButton({
  label,
  confirmText,
  onConfirm,
  children,
  disabled,
  className = "shrink-0 cursor-pointer text-ink-48 hover:text-danger disabled:cursor-default disabled:opacity-40",
  armedClassName = "shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-[12px] font-medium text-danger ring-1 ring-danger ring-inset",
}: {
  /** What the icon does, for screen readers and the tooltip. */
  label: string;
  /** Shown once armed, e.g. "Delete building and 3 inside?" */
  confirmText: string;
  onConfirm: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  armedClassName?: string;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? confirmText : label}
      title={armed ? undefined : label}
      className={armed ? armedClassName : className}
      disabled={disabled}
      onClick={(e) => {
        // The second half of a double-click is not a confirmation.
        if (e.detail > 1) return;
        if (armed) {
          setArmed(false);
          onConfirm();
          return;
        }
        // Safari doesn't focus a clicked button, and onBlur is what disarms.
        e.currentTarget.focus();
        setArmed(true);
      }}
      onBlur={() => setArmed(false)}
      onKeyDown={(e) => {
        if (armed && e.key === "Escape") {
          e.stopPropagation();
          setArmed(false);
        }
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}
