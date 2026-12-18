"use client";

import { MapPin, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { BUTTON_LG, ICON_ACTION, SURFACE } from "@/components/atoms/styles";

export interface SearchItem {
  id: string;
  label: string;
  /** What it is: a category, or "Another view". */
  detail?: string;
  color?: string;
  run: () => void;
}

const SHOWN = 30;

/**
 * "Find" for visitors: type a unit or place name, pick it, and the map goes
 * there. ↓ ↑ move through the results, Enter takes the first, Escape closes.
 */
export function ViewerSearch({ items }: { items: SearchItem[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const typed = query.trim().toLowerCase();
  const found = typed ? items.filter((i) => `${i.label} ${i.id} ${i.detail ?? ""}`.toLowerCase().includes(typed)) : items;

  const close = (refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) requestAnimationFrame(() => opener.current?.focus());
  };
  const pick = (item: SearchItem) => {
    close(false);
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const stops = [...(box.current?.querySelectorAll<HTMLElement>("input, li button") ?? [])];
      const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
      next?.focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  if (!open) {
    return (
      <button ref={opener} type="button" onClick={() => setOpen(true)} className={`${BUTTON_LG} shadow-[0_4px_16px_rgba(0,0,0,0.12)]`} aria-label="Find a place">
        <Search className="size-4" aria-hidden />
        <span className="hidden sm:inline">Find</span>
      </button>
    );
  }
  return (
    <div
      ref={box}
      onKeyDown={onKeyDown}
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close(false)}
      className={`absolute top-0 right-0 flex max-h-[min(60dvh,26rem)] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden ${SURFACE}`}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-hairline pr-2 pl-3">
        <Search className="size-4 shrink-0 text-ink-48" aria-hidden />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && found[0] && pick(found[0])}
          aria-label="Find a place"
          placeholder="Search by name, e.g. 4001"
          autoComplete="off"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 bg-transparent text-base !outline-none placeholder:text-ink-48 sm:text-sm"
        />
        <button type="button" className={ICON_ACTION} onClick={() => close()} aria-label="Close search">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-1">
        {found.slice(0, SHOWN).map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => pick(item)} className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm hover:bg-selected focus:bg-selected">
              <MapPin className="size-4 shrink-0 text-ink-48" style={{ color: item.color }} aria-hidden />
              <span className="truncate font-medium">{item.label}</span>
              {item.detail && <span className="ml-auto shrink-0 text-xs text-ink-48">{item.detail}</span>}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="shrink-0 px-3 pb-2 text-xs text-ink-48 empty:hidden">
        {!found.length ? `Nothing matches “${query}”.` : found.length > SHOWN ? `${found.length - SHOWN} more. Keep typing to narrow it down.` : ""}
      </p>
    </div>
  );
}
