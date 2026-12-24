"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BUILTIN_ICONS, BUILTIN_PREFIX } from "@/lib/icons";
import { PinIcon } from "@/components/atoms/pin-icon";
import { BUTTON, LINK, SURFACE } from "@/components/atoms/styles";
import { uploadImage } from "@/lib/scene-image";

interface Props {
  /** Current icon ("builtin:<name>", an image path / URL) or none. */
  value?: string;
  /** Colour the built-in symbols are drawn on (the category's / pin's colour). */
  color: string;
  onChange: (icon: string | undefined) => void;
  onStatus: (message: string, error?: boolean) => void;
  /** Size of the button showing the current icon. */
  size?: number;
  /** Which side the menu opens towards. */
  align?: "left" | "right";
}

/** The menu's width (px) and its gap from the button and the window's edges. */
const WIDTH = 256;
const GAP = 8;

type Place = { left: number; top?: number; bottom?: number; maxHeight: number };

/**
 * Pick a pin icon: one of the built-in symbols (no files needed), your own
 * image, or none (the pin shows its label instead).
 * The menu floats over the page (as in `Select`), so no panel can cover or cut it.
 */
export function IconPicker({ value, color, onChange, onStatus, size = 32, align = "left" }: Props) {
  const [place, setPlace] = useState<Place | null>(null);
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 2 * GAP;
    const above = r.top - 2 * GAP;
    const flip = below < 320 && above > below;
    const left = align === "right" ? r.right - WIDTH : r.left;
    setPlace({
      left: Math.max(GAP, Math.min(left, window.innerWidth - WIDTH - GAP)),
      ...(flip ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
      maxHeight: flip ? above : below,
    });
  };
  const close = () => {
    setPlace(null);
    button.current?.focus({ preventScroll: true });
  };
  const pick = (icon: string | undefined) => {
    onChange(icon);
    close();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || !place) return;
    e.preventDefault(); // not also "clear the selection"
    e.stopPropagation();
    close();
  };

  // Placed in viewport coordinates: closes when the page scrolls / resizes, or on a click elsewhere.
  useEffect(() => {
    if (!place) return;
    const box = menu.current;
    (box?.querySelector<HTMLElement>("[aria-pressed=true]") ?? box?.querySelector("button"))?.focus({ preventScroll: true });
    const away = (e: Event) => {
      if (e.target instanceof Node && (menu.current?.contains(e.target) || button.current?.contains(e.target))) return;
      setPlace(null);
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", away, true);
    };
  }, [place]);

  return (
    <div className="shrink-0">
      <button
        ref={button}
        type="button"
        className="flex cursor-pointer items-center justify-center rounded-full hover:ring-2 hover:ring-action-focus"
        style={{ width: size, height: size }}
        onClick={() => (place ? close() : open())}
        onKeyDown={onKeyDown}
        aria-label="Choose an icon"
        aria-haspopup="dialog"
        aria-expanded={!!place}
        title="Choose an icon"
      >
        {value ? (
          <PinIcon icon={value} color={color} size={size} disc />
        ) : (
          <span className="flex h-full w-full items-center justify-center rounded-full border border-dashed border-hairline-strong text-[11px] text-ink-48">icon</span>
        )}
      </button>
      {place &&
        createPortal(
          <div
            ref={menu}
            role="dialog"
            aria-label="Choose an icon"
            onKeyDown={onKeyDown}
            // The portal still bubbles to whatever wraps the picker; keep clicks here.
            onClick={(e) => e.stopPropagation()}
            className={`apple-ui animate-fade fixed z-[100] space-y-2.5 overflow-y-auto overscroll-contain p-3 ${SURFACE}`}
            style={{ width: WIDTH, ...place }}
          >
            <div className="text-[12px] font-semibold text-ink">Built-in icons</div>
            <div className="grid grid-cols-6 gap-1.5">
              {Object.entries(BUILTIN_ICONS).map(([name, { label }]) => {
                const icon = BUILTIN_PREFIX + name;
                return (
                  <button
                    key={name}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={value === icon}
                    className={`flex cursor-pointer items-center justify-center rounded-full p-0.5 hover:bg-black/5 ${value === icon ? "ring-2 ring-action-focus" : ""}`}
                    onClick={() => pick(icon)}
                  >
                    <PinIcon icon={icon} color={color} size={28} />
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 border-t border-hairline pt-2.5 text-xs">
              <label className={`${BUTTON} flex-1 ${busy ? "opacity-50" : ""}`}>
                {busy ? "Uploading…" : "Upload your own…"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setBusy(true);
                    try {
                      pick((await uploadImage(file)).src);
                    } catch (err) {
                      onStatus((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>
              <button type="button" className={LINK} onClick={() => pick(undefined)}>
                No icon
              </button>
            </div>
            <p className="text-[12px] leading-snug text-ink-48">Built-in symbols use this colour. No icon: the pin shows its name.</p>
          </div>,
          document.body,
        )}
    </div>
  );
}
