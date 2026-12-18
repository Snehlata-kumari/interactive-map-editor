"use client";

import { Compass, Eye, ImagePlus, type LucideIcon, Pentagon, Tags } from "lucide-react";
import { BUTTON, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { DialogShell } from "@/components/organisms/common/dialog-shell";

const STEPS: [LucideIcon, string, string][] = [
  [ImagePlus, "Add a picture", "A masterplan, floor plan or render. Each picture is a “scene” in the left panel."],
  [Pentagon, "Mark the places", "Use the tools at the bottom: Polygon to draw an area, Wand to trace it with one click, Pin for a spot."],
  [Tags, "Say what each one is", "Click a place, then fill in its name, category and what it opens, in the right panel."],
  [Eye, "Check and save", "Preview shows the map as a visitor sees it. Save keeps your work."],
];

/** What the editor is for, in four steps. Shown on the first visit and from Help. */
export function GuideDialog({ onClose, onNewProject }: { onClose: () => void; onNewProject: () => void }) {
  return (
    <DialogShell
      titleId="guide-title"
      icon={Compass}
      title="How it works"
      subtitle="Turn a picture into a map that visitors can click."
      onClose={onClose}
      footer={
        <>
          <span className="text-xs text-ink-48">Open this again from Help, at the top.</span>
          <button type="button" className={BUTTON} onClick={onNewProject}>
            New project
          </button>
          <button type="button" className={PRIMARY_BUTTON} onClick={onClose}>
            Got it
          </button>
        </>
      }
    >
      <ol className="space-y-3.5">
        {STEPS.map(([Icon, title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-parchment text-ink">
              <Icon className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block text-xs font-semibold text-ink">
                {i + 1}. {title}
              </span>
              <span className="block text-xs leading-relaxed text-ink-48">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </DialogShell>
  );
}
