"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { useModKey } from "@/lib/use-mod-key";
import { ON_DARK_BUTTON, ON_DARK_LINK, PRIMARY_BUTTON } from "@/components/atoms/styles";

interface Props {
  /** Found and not yet added. */
  count: number;
  noun: string;
  /** Earlier results that could be replaced ("areas and pins"). */
  replaceWhat?: string;
  replaceExisting: boolean;
  onReplaceExisting: (on: boolean) => void;
  onAdd: () => void;
  onDiscard: () => void;
  /** A tool panel lies over the left of the canvas: keep clear of it. */
  besidePanel?: boolean;
  /** Generated results: move them all a little before adding. `aspect`: image width / height. */
  review?: { aspect: number; onNudge: (dx: number, dy: number) => void; onCompare?: () => void };
}

const CENTRED = "animate-drop left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2";
// Centred in what the panel (left) and the zoom buttons (right) leave; on a narrow screen, as usual.
const BESIDE = "animate-fade max-md:animate-drop max-md:left-1/2 max-md:w-max max-md:max-w-[calc(100%-1.5rem)] max-md:-translate-x-1/2 md:right-16 md:left-78 md:mx-auto md:w-fit";

/** Over the canvas while detected or generated shapes wait to be added. */
export function DetectionBanner({ count, noun, replaceWhat, replaceExisting, onReplaceExisting, onAdd, onDiscard, besidePanel, review }: Props) {
  const mod = useModKey();
  return (
    <div className={`absolute top-3 z-20 flex ${besidePanel ? BESIDE : CENTRED} flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-lg bg-tile/95 px-5 py-2.5 text-xs font-medium text-on-fill`}>
      {count} {noun} found — not in your project until you add them
      {replaceWhat && (
        <label className="flex items-center gap-1 font-normal" title={`Removes the earlier results of the same kinds and adds these instead (${mod} Z undoes)`}>
          <Checkbox checked={replaceExisting} onCheckedChange={(isOn) => onReplaceExisting(isOn === true)} />
          replace the {replaceWhat} already here
        </label>
      )}
      <button type="button" onClick={onAdd} className={PRIMARY_BUTTON}>
        {replaceExisting && replaceWhat ? `Replace with ${count} ${noun}` : `Add ${count} ${noun}`}
      </button>
      <button type="button" onClick={onDiscard} className={ON_DARK_LINK}>
        Discard
      </button>
      {review && (
        <div className="flex basis-full flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-on-fill/15 pt-2 font-normal">
          <span className="text-on-fill/70">Review</span>
          {review.onCompare && (
            <button type="button" onClick={review.onCompare} className={ON_DARK_BUTTON}>
              Compare on reference
            </button>
          )}
          <span className="text-on-fill/70">Nudge all</span>
          <span className="flex items-center gap-0.5">
            {(
              [
                [ArrowLeft, "left", -1, 0],
                [ArrowUp, "up", 0, -1],
                [ArrowDown, "down", 0, 1],
                [ArrowRight, "right", 1, 0],
              ] as const
            ).map(([Icon, name, dx, dy]) => (
              <button
                key={name}
                type="button"
                aria-label={`Nudge all ${noun} ${name}`}
                title="Shift+click = 5× bigger step"
                onClick={(e) => {
                  const step = e.shiftKey ? 0.5 : 0.1;
                  review.onNudge(dx * step, dy * step * review.aspect);
                }}
                className="flex size-6 cursor-pointer items-center justify-center rounded-md bg-on-fill/15 hover:bg-on-fill/25"
              >
                <Icon className="size-3.5" aria-hidden />
              </button>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}
