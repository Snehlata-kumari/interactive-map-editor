"use client";

import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { Kbd } from "@/components/atoms/kbd";
import { DIALOG } from "@/components/atoms/styles";
import type { IconType } from "@/components/atoms/types";

export interface Command {
  id: string;
  group: string;
  label: string;
  /** Shown after the label, and searched too. */
  detail?: string;
  keys?: string;
  icon: IconType;
  run: () => void;
}

/** Rows shown per group: enough to choose from, few enough to stay quick. */
const PER_GROUP = 8;

/**
 * ⌘K: type to find a scene, a shape or an action. ↑ ↓ to move, Enter to run.
 * Put it inside a <Modal>, which owns Escape and focus.
 */
export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const counts = new Map<string, number>();
    const typed = words.join(" ");
    const groups = [...new Set(commands.map((c) => c.group))];
    // Within a group, a name that matches what was typed beats a match on the id.
    const rank = (c: Command) => (c.label.toLowerCase() === typed ? 0 : c.label.toLowerCase().includes(typed) ? 1 : 2);
    const sorted = [...commands].sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || (typed ? rank(a) - rank(b) : 0));
    return sorted.filter((c) => {
      const text = `${c.group} ${c.label} ${c.detail ?? ""}`.toLowerCase();
      if (!words.every((w) => text.includes(w))) return false;
      const n = (counts.get(c.group) ?? 0) + 1;
      counts.set(c.group, n);
      return n <= PER_GROUP;
    });
  }, [commands, query]);
  const current = Math.min(active, Math.max(0, found.length - 1));
  const optionId = (i: number) => `${listId}-${i}`;

  useEffect(() => {
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current, listId]);

  const run = (c: Command) => {
    onClose();
    // After the dialog has handed focus back, so the command can move it again.
    setTimeout(c.run, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (found.length) setActive((current + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
    } else if (e.key === "Enter" && found[current]) {
      e.preventDefault();
      run(found[current]);
    }
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`${DIALOG} flex max-h-[68vh] w-full max-w-lg flex-col overflow-hidden`}>
        <div className="flex shrink-0 items-center gap-2.5 border-b border-hairline px-3.5">
          <Search className="size-4 shrink-0 text-ink-48" aria-hidden />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={found.length ? optionId(current) : undefined}
            aria-label="Search scenes, shapes and actions"
            placeholder="Search scenes, shapes and actions…"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-11 w-full bg-transparent text-sm !outline-none placeholder:text-ink-48"
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {found.map((c, i) => (
            <li key={c.id} role="presentation">
              {c.group !== found[i - 1]?.group && <p className="px-2 pt-2 pb-1 text-[12px] font-medium text-ink-48">{c.group}</p>}
              <div
                id={optionId(i)}
                role="option"
                aria-selected={i === current}
                onPointerMove={() => setActive(i)}
                onClick={() => run(c)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-xs ${i === current ? "bg-selected" : ""}`}
              >
                <c.icon className="size-4 shrink-0 text-ink-48" />
                <span className="truncate font-medium">{c.label}</span>
                {c.detail && <span className="truncate text-ink-48">{c.detail}</span>}
                {c.keys && (
                  <span className="ml-auto shrink-0">
                    <Kbd>{c.keys}</Kbd>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
        {!found.length && (
          <p role="status" className="px-4 pb-6 text-center text-xs text-ink-48">
            Nothing matches “{query}”.
          </p>
        )}
      </div>
    </div>
  );
}
