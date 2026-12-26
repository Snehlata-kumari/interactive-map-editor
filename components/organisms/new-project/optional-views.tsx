"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { useState } from "react";
import { HINT } from "@/components/atoms/styles";
import { assetKey, type DraftFile } from "@/lib/draft";
import { isViewUse, VIEW_USES, type ContractTemplate } from "@/lib/templates/manifest";
import { FileSlot } from "./file-slot";

type Asset = ContractTemplate["assets"][number];

const GROUPS = [
  { feature: "angles", label: "Front / back view", hint: "Visitors switch sides with buttons at the bottom of the site." },
  { feature: "films", label: "Day / night view", hint: "Visitors switch between the picture and the videos with cards at the bottom of the site." },
] as const;

/**
 * The other ways to look at an item its template offers: other sides, day and
 * night videos. Each is a tick box that opens its uploads; what gets no file
 * is left out of the project, so the site shows no button for it.
 */
export function OptionalViews({ assets, ...slot }: {
  /** The files of this item's level. */
  assets: Asset[];
  draftId: string;
  entity: string;
  files: DraftFile[];
  onAdd: (file: DraftFile) => void;
  onRemove: (file: DraftFile) => void;
  beforeUpload: () => Promise<void>;
}) {
  const [opened, setOpened] = useState<string[]>([]);
  return GROUPS.map(({ feature, label, hint }) => {
    const mine = assets.filter((a) => isViewUse(a.use) && VIEW_USES[a.use] === feature);
    if (!mine.length) return null;
    const filled = mine.some((a) => slot.files.some((f) => f.asset === assetKey(a) && f.entity === slot.entity));
    const on = filled || opened.includes(feature);
    return (
      <div key={feature} className="space-y-2">
        <label className="flex w-fit cursor-pointer items-center gap-1.5 text-xs font-medium text-ink" title={filled ? "Remove its files to turn it off" : undefined}>
          <Checkbox checked={on} disabled={filled} onCheckedChange={(isOn) => setOpened(isOn === true ? [...opened, feature] : opened.filter((x) => x !== feature))} />
          {label}
          <span className="font-normal text-ink-48">(optional)</span>
        </label>
        {on && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {mine.map((a) => (
                <FileSlot key={a.id} asset={a} {...slot} />
              ))}
            </div>
            <p className={HINT}>{hint} Without a file, it isn&apos;t shown.</p>
          </>
        )}
      </div>
    );
  });
}
