"use client";

import { X } from "lucide-react";

/** The ✕ that closes a dialog, panel, card or toast. Position it with `className` (negative margins). */
export function CloseButton({
  onClick,
  label = "Close",
  size = "md",
  tone = "default",
  disabled,
  className = "",
}: {
  onClick: () => void;
  label?: string;
  size?: "sm" | "md";
  /** `inverse` = on a dark surface. */
  tone?: "default" | "inverse";
  disabled?: boolean;
  className?: string;
}) {
  const box = size === "sm" ? "size-6" : "size-7";
  const colour = tone === "inverse" ? "text-on-fill/80 hover:bg-on-fill/15 hover:text-on-fill" : "text-ink-48 hover:bg-hover hover:text-ink";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`flex ${box} shrink-0 cursor-pointer items-center justify-center rounded-md disabled:opacity-40 ${colour} ${className}`}
    >
      <X className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />
    </button>
  );
}
