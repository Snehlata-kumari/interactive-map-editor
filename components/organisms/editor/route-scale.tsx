"use client";

import { Ruler } from "lucide-react";
import { useState } from "react";
import { BUTTON, HINT, INPUT, LINK, LINK_MUTED } from "@/components/atoms/styles";
import { distanceText, timeText } from "@/contract/routes.ts";
import { suggestRoute, widthFrom } from "@/lib/routes";
import type { Scene, Shape, ShapeRoute } from "@/lib/types";

/**
 * The scene's map scale, set from a line of known length, and what it says
 * about this line: a route can take that distance and time.
 */
export function RouteScale({ scene, shape, onScale, onUse }: {
  scene: Scene;
  shape: Shape;
  onScale: (widthMetres: number | undefined) => void;
  /** Absent for a line that isn't a route. */
  onUse?: (suggested: Partial<ShapeRoute>) => void;
}) {
  const [isSetting, setSetting] = useState(false);
  const [metres, setMetres] = useState("");
  const suggested = suggestRoute(scene, shape.points, shape.route?.mode);
  const width = widthFrom(scene, shape.points, Number(metres));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!width) return;
    onScale(width);
    setSetting(false);
    setMetres("");
  };

  return (
    <div className="space-y-1.5 rounded-md border border-hairline p-2">
      {suggested && (
        <p className="text-xs text-ink">
          This line measures about <b>{distanceText(suggested.distance, "km")}</b>
          {suggested.minutes !== undefined && <>, {timeText(suggested.minutes)}</>}.
        </p>
      )}
      {suggested && onUse && (
        <button type="button" className={`${BUTTON} w-full`} onClick={() => onUse(suggested)}>
          Use {suggested.minutes !== undefined ? "these" : "this distance"}
        </button>
      )}
      {isSetting ? (
        <form className="space-y-1.5" onSubmit={handleSubmit}>
          <label className="block space-y-1">
            <span className={HINT}>How long is this line on the ground, in metres?</span>
            <input type="number" min={1} step="any" className={INPUT} value={metres} onChange={(e) => setMetres(e.target.value)} autoFocus />
          </label>
          <div className="flex items-center gap-2">
            <button type="submit" className={BUTTON} disabled={!width}>
              Set scale
            </button>
            <button type="button" className={LINK_MUTED} onClick={() => setSetting(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button type="button" className={`${LINK} inline-flex items-center gap-1`} onClick={() => setSetting(true)}>
            <Ruler className="size-3.5" aria-hidden />
            {scene.widthMetres ? "Change map scale" : "Set map scale from this line"}
          </button>
          {scene.widthMetres && (
            <button type="button" className={LINK_MUTED} onClick={() => onScale(undefined)}>
              Remove
            </button>
          )}
        </div>
      )}
      <p className={HINT}>
        {scene.widthMetres
          ? `The picture is about ${distanceText(scene.widthMetres / 1000, "km")} wide. Right only for a top-down plan.`
          : "Set it once and routes here get a suggested distance and time. Needs a top-down plan."}
      </p>
    </div>
  );
}
