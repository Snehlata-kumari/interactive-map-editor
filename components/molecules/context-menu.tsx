"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SURFACE } from "@/components/atoms/styles";

export interface MenuItem {
  label: string;
  icon: LucideIcon;
  keys?: string;
  onSelect?: () => void;
  /** A second list, shown in place of the first. */
  items?: MenuItem[];
  isDanger?: boolean;
  isDisabled?: boolean;
}

const EDGE = 8;
const ITEM = "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-hover focus-visible:bg-hover disabled:cursor-default disabled:opacity-40";

/** A menu at the pointer (right-click). Arrows move, Escape or a click outside closes. */
export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [list, setList] = useState(items);
  const [place, setPlace] = useState({ left: x, top: y });
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // Keep it on screen, and put the keyboard on its first item.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPlace({
      left: Math.max(EDGE, Math.min(x, window.innerWidth - el.offsetWidth - EDGE)),
      top: Math.max(EDGE, Math.min(y, window.innerHeight - el.offsetHeight - EDGE)),
    });
    el.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
  }, [x, y, list]);

  useEffect(() => {
    const onOutside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) close.current();
    };
    window.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("wheel", onOutside, true);
    return () => {
      window.removeEventListener("pointerdown", onOutside, true);
      window.removeEventListener("wheel", onOutside, true);
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // The editor's own shortcuts must not act while the menu is open.
    e.stopPropagation();
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      return onClose();
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const buttons = [...ref.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div ref={ref} role="menu" onKeyDown={handleKeyDown} onContextMenu={(e) => e.preventDefault()} className={`animate-pop fixed z-50 max-h-80 w-56 overflow-y-auto p-1 ${SURFACE}`} style={place}>
      {list.map(({ label, icon: Icon, keys, onSelect, items: more, isDanger, isDisabled }, i) => (
        <button
          key={`${i}-${label}`}
          type="button"
          role="menuitem"
          disabled={isDisabled}
          className={`${ITEM} ${isDanger ? "text-danger" : "text-ink"}`}
          onClick={() => {
            if (more) return setList(more);
            onClose();
            onSelect?.();
          }}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {keys && <span className="shrink-0 text-ink-48">{keys}</span>}
        </button>
      ))}
    </div>
  );
}
