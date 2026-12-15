"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";
import { BUTTON } from "@/components/atoms/styles";
import { uploadVideo } from "@/lib/scene-image";
import type { Orbit } from "@/lib/types";

/** An orbit scene's turning building (scene.orbit): what it is, its video
 *  (replace it, e.g. after opening a backup without it), or remove it. The
 *  building's measurements come with the scene; they aren't edited here. */
export function OrbitField({ orbit, units, onChange, onStatus }: {
  orbit: Orbit;
  /** Shapes placed on the building (with a slot). */
  units: number;
  onChange: (orbit: Orbit | undefined) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const pick = async (file: File) => {
    setBusy(true);
    try {
      onChange({ ...orbit, video: await uploadVideo(file) });
      onStatus(`Orbit video set — it must have the same ${orbit.frames} frames the building was measured on`);
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-hairline-strong bg-parchment/60 p-2.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
        <RotateCw className="size-3.5 text-ink-48" aria-hidden />
        Turning building (orbit video)
      </span>
      <p className="text-[11px] text-ink-48">
        {orbit.tower.floors} floors · {orbit.frames} frames · {units} units placed on the building. Turn it with the bar on the map; units follow the building on every frame.
      </p>
      <p className="truncate text-[11px] text-ink-48" title={orbit.video}>{orbit.video}</p>
      <div className="flex gap-2">
        <label className={`${BUTTON} flex-1 ${busy ? "opacity-50" : ""}`}>
          {busy ? "Adding…" : "Replace video"}
          <input type="file" accept="video/mp4,video/webm" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && pick(e.target.files[0]).finally(() => (e.target.value = ""))} />
        </label>
        <button
          type="button"
          className={`${BUTTON} ${confirm ? "border-danger bg-danger/10 text-danger" : ""}`}
          onClick={() => (confirm ? onChange(undefined) : setConfirm(true))}
          onBlur={() => setConfirm(false)}
          title="Back to a still image; units keep their first-frame outlines"
        >
          {confirm ? "Sure?" : "Remove"}
        </button>
      </div>
    </div>
  );
}
