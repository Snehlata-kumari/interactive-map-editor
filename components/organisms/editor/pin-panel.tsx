"use client";

import { MapPin } from "lucide-react";
import { HINT } from "@/components/atoms/styles";
import { PinIcon } from "@/components/atoms/pin-icon";
import { PANEL, PanelHeader } from "@/components/molecules/panel-header";
import { Select } from "@/components/molecules/select";
import { categoriesFor } from "@/lib/amenities";
import type { Project } from "@/lib/types";

/** The Pin tool's panel: which group the next pins belong to. */
export function PinPanel({ project, group, onGroup, onClose }: { project: Project; group: string; onGroup: (id: string) => void; onClose: () => void }) {
  const groups = categoriesFor(project, ["pin"]);
  const chosen = groups.find((g) => g.id === group);
  return (
    <div className={PANEL}>
      <PanelHeader icon={MapPin} title="Add amenities and landmarks" onClose={onClose} />
      <label className="flex items-center gap-2">
        {chosen?.icon && <PinIcon icon={chosen.icon} color={chosen.color} size={28} disc />}
        <Select aria-label="Group of the new pins" className="min-w-0 flex-1" value={chosen?.id ?? ""} options={[{ value: "", label: "Plain pin (no group)" }, ...groups.map((g) => ({ value: g.id, label: g.label }))]} onChange={onGroup} />
      </label>
      <p className={HINT}>Click the image for each one. Make groups, and choose their icon and colour, under Project → Amenities and landmarks.</p>
    </div>
  );
}
