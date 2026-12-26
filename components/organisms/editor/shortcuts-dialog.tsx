"use client";

import { Keyboard } from "lucide-react";
import { Kbd } from "@/components/atoms/kbd";
import { BUTTON } from "@/components/atoms/styles";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { useModKey } from "@/lib/use-mod-key";
import { TOOLS } from "./floating-tools";

/** Every keyboard shortcut on one sheet (press ?). */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const mod = useModKey();
  const groups: [string, [string, string[]][]][] = [
    ["Tools", TOOLS.map((t) => [t.label, [t.key]])],
    [
      "Shapes",
      [
        ["Select all", [`${mod} A`]],
        ["Add to the selection", ["Shift click"]],
        ["Box select", ["Shift drag"]],
        ["Copy / paste, also into another scene", [`${mod} C`, `${mod} V`]],
        ["Duplicate", [`${mod} D`]],
        ["Shape actions", ["Right click"]],
        ["Move a little / more", ["Arrows", "Shift Arrows"]],
        ["Delete", ["Delete"]],
        ["Clear the selection", ["Esc"]],
      ],
    ],
    [
      "Editor",
      [
        ["Search everything", [`${mod} K`]],
        ["Save", [`${mod} S`]],
        ["Undo", [`${mod} Z`]],
        ["Redo", [`${mod} ⇧ Z`]],
        ["Project panel", ["["]],
        ["Inspector", ["]"]],
        ["This sheet", ["?"]],
      ],
    ],
  ];
  return (
    <DialogShell
      titleId="shortcuts-title"
      icon={Keyboard}
      title="Keyboard shortcuts"
      onClose={onClose}
      footer={
        <button type="button" className={BUTTON} onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {groups.map(([title, rows]) => (
          <section key={title}>
            <h3 className="mb-1 text-xs font-semibold">{title}</h3>
            <dl>
              {rows.map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b border-hairline py-1 text-xs last:border-b-0">
                  <dt className="text-ink-80">{label}</dt>
                  <dd className="flex shrink-0 gap-1">
                    {keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </DialogShell>
  );
}
