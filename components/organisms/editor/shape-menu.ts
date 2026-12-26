/**
 * What the right-click menu on the canvas offers.
 */
import { ArrowLeftRight, ClipboardPaste, Copy, CopyPlus, Eye, EyeOff, Footprints, Lock, MousePointer2, Route, Trash2, Unlock } from "lucide-react";
import type { MenuItem } from "@/components/molecules/context-menu";
import { isRoute, otherMode, placesOf } from "@/lib/routes";
import type { Scene, Shape } from "@/lib/types";

export interface ShapeActions {
  mod: string;
  canPaste: boolean;
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
  remove: () => void;
  selectAll: () => void;
  change: (patch: Partial<Shape>) => void;
  addRoute: (fromId: string) => void;
  returnRoute: () => void;
  modeRoute: () => void;
}

export function shapeMenu(scene: Scene, selected: Shape[], a: ShapeActions): MenuItem[] {
  const paste: MenuItem = { label: "Paste here", icon: ClipboardPaste, keys: `${a.mod} V`, onSelect: a.paste, isDisabled: !a.canPaste };
  if (!selected.length) return [paste, { label: "Select all", icon: MousePointer2, keys: `${a.mod} A`, onSelect: a.selectAll }];

  const single = selected.length === 1 ? selected[0] : undefined;
  const isLocked = selected.every((s) => s.locked);
  const isHidden = selected.every((s) => s.hidden);
  const others = single && single.kind !== "line" && !scene.orbit ? placesOf(scene).filter((p) => p.id !== single.id) : [];
  return [
    { label: "Copy", icon: Copy, keys: `${a.mod} C`, onSelect: a.copy },
    paste,
    { label: "Duplicate", icon: CopyPlus, keys: `${a.mod} D`, onSelect: a.duplicate },
    ...(others.length
      ? [{ label: "Add a route to here from…", icon: Route, items: others.map((p) => ({ label: p.label || p.id, icon: Route, onSelect: () => a.addRoute(p.id) })) }]
      : []),
    ...(single && isRoute(single)
      ? [
          { label: "Add return route", icon: ArrowLeftRight, onSelect: a.returnRoute },
          { label: otherMode(single.route.mode) === "walk" ? "Add walking version" : "Add driving version", icon: Footprints, onSelect: a.modeRoute },
        ]
      : []),
    { label: isLocked ? "Unlock" : "Lock", icon: isLocked ? Unlock : Lock, onSelect: () => a.change({ locked: !isLocked || undefined }) },
    { label: isHidden ? "Show in viewer" : "Hide in viewer", icon: isHidden ? Eye : EyeOff, onSelect: () => a.change({ hidden: !isHidden || undefined }) },
    { label: "Delete", icon: Trash2, keys: "Del", onSelect: a.remove, isDanger: true, isDisabled: isLocked },
  ];
}
