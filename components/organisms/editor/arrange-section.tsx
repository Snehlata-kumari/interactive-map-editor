"use client";

import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, type LucideIcon } from "lucide-react";
import { ICON_BUTTON } from "@/components/atoms/styles";
import { Section } from "@/components/molecules/section";
import { Tip } from "@/components/molecules/tooltip";
import type { Arrangement } from "@/lib/arrange";

const ACTIONS: [Arrangement, string, LucideIcon][] = [
  ["left", "Line up left", AlignStartVertical],
  ["center", "Line up centres across", AlignCenterVertical],
  ["right", "Line up right", AlignEndVertical],
  ["top", "Line up top", AlignStartHorizontal],
  ["middle", "Line up middles", AlignCenterHorizontal],
  ["bottom", "Line up bottom", AlignEndHorizontal],
  ["spread-x", "Space evenly across", AlignHorizontalDistributeCenter],
  ["spread-y", "Space evenly down", AlignVerticalDistributeCenter],
];

/** Inspector: line up or space out the selected pins. */
export function ArrangeSection({ count, onArrange }: { count: number; onArrange: (how: Arrangement) => void }) {
  return (
    <Section title="Arrange pins">
      <div className="grid w-fit grid-cols-4 gap-1">
        {ACTIONS.map(([how, label, Icon]) => (
          <Tip key={how} label={label} side="bottom">
            <button type="button" className={ICON_BUTTON} aria-label={label} disabled={how.startsWith("spread") && count < 3} onClick={() => onArrange(how)}>
              <Icon className="size-4" aria-hidden />
            </button>
          </Tip>
        ))}
      </div>
    </Section>
  );
}
