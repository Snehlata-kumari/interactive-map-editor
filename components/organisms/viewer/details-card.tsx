"use client";

import { ArrowRight, ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Category, Shape } from "@/lib/types";
import { CloseButton } from "@/components/atoms/close-button";
import { BUTTON_LG, PRIMARY_BUTTON_LG, SURFACE } from "@/components/atoms/styles";

interface Props {
  shape: Shape;
  category?: Category;
  /** Title of the linked scene, if the shape links somewhere. */
  linkTitle?: string;
  onClose: () => void;
  onEnter: () => void;
}

/** Non-modal details panel for a clicked shape. Focus moves into it on open
 *  and back to the clicked shape on close; Escape closes (SceneViewer). */
export function DetailsCard({ shape, category, linkTitle, onClose, onEnter }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => opener?.focus?.();
  }, [shape.id]);

  const info = Object.entries(shape.info ?? {});

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={shape.label || shape.id}
      tabIndex={-1}
      className={`animate-pop absolute inset-x-2 bottom-2 z-30 max-h-[70%] overflow-y-auto outline-none sm:inset-x-auto sm:top-16 sm:right-4 sm:bottom-auto sm:max-h-[calc(100%-5rem)] sm:w-[22rem] ${SURFACE}`}
    >
      {shape.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shape.image} alt="" className="h-40 w-full object-cover" />
      )}
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base leading-snug font-semibold">{shape.label || shape.id}</h2>
            {category && (
              <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-48">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: category.color }} />
                {category.label}
              </span>
            )}
          </div>
          <CloseButton onClick={onClose} className="-mt-1 -mr-1" />
        </div>

        {shape.description && <p className="text-sm whitespace-pre-line text-ink-80">{shape.description}</p>}

        {info.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
            {info.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-48">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex flex-wrap gap-2 pt-1 empty:hidden">
          {shape.link && (
            <button type="button" onClick={onEnter} className={`${PRIMARY_BUTTON_LG} flex-1`}>
              {linkTitle ? `View ${linkTitle}` : "View"}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
          {shape.url && (
            <a href={shape.url} target="_blank" rel="noreferrer" className={`${BUTTON_LG} flex-1`}>
              Open link
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
