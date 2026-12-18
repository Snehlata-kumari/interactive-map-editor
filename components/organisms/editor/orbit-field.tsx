"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";
import { BUTTON } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { rescaleKeys } from "@/lib/orbit-shapes";
import { uploadOrbitVideo, uploadVideo } from "@/lib/scene-image";
import type { Scene } from "@/lib/types";

/** A scene's turning building (scene.orbit): make the scene one from a video
 *  (a drone orbit, a 360° render of a villa…), set how many steps it turns
 *  in, replace the video, or remove it. Shapes are then drawn frame by frame
 *  (turn it with the bar on the map); a building measured outside the editor
 *  (`tower`) places its units itself. */
export function OrbitField({ scene, onChange, onStatus }: {
  scene: Scene;
  onChange: (patch: Partial<Scene>) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const orbit = scene.orbit;

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  /** A new turning video: its first frame becomes the scene image. */
  const create = (file: File) =>
    run(async () => {
      const { video, frames, image, width, height } = await uploadOrbitVideo(file);
      if (Math.abs(width / height - scene.width / scene.height) > 0.01 && scene.shapes.length) {
        onStatus("The video has a different shape than the old image — check the shapes on it", true);
      } else {
        onStatus(`Turning building added (${frames} steps). Turn it with the bar on the map and draw on any frame.`);
      }
      onChange({ orbit: { video, frames }, video: undefined, image, width, height });
    });
  const replace = (file: File) =>
    run(async () => {
      onChange({ orbit: { ...orbit!, video: await uploadVideo(file) } });
      onStatus("Video replaced — it should show the same turn, or the drawn outlines won't line up");
    });
  const setSteps = (value: string) => {
    const frames = Math.round(Number(value));
    if (!orbit || !(frames >= 2 && frames <= 2000)) return onStatus("Use a number of steps from 2 to 2000", true);
    onChange({ orbit: { ...orbit, frames }, shapes: rescaleKeys(scene.shapes, orbit.frames, frames) });
  };
  /** Back to a still image: outlines keep their first frame's. */
  const remove = () => onChange({ orbit: undefined, shapes: scene.shapes.map((s) => ({ ...s, keys: undefined })) });

  const fileInput = (pick: (file: File) => void) => (
    <input type="file" accept="video/mp4,video/webm" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} onClick={(e) => (e.currentTarget.value = "")} />
  );
  const title = (
    <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
      <RotateCw className="size-3.5 text-ink-48" aria-hidden />
      Turning building
    </span>
  );

  if (!orbit) {
    return (
      <div className="space-y-2 rounded-lg border border-dashed border-hairline-strong bg-parchment/60 p-2.5">
        {title}
        <p className="text-[12px] text-ink-48">
          A video circling a building, villa or block (drone orbit or 360° render, MP4 or WebM). Visitors turn it by dragging; you draw floors and units on it frame by frame. Its first frame becomes the scene image.
        </p>
        <label className={`${BUTTON} w-full ${busy ? "opacity-50" : ""}`}>
          {busy ? "Adding…" : "+ Make it a turning building"}
          {fileInput(create)}
        </label>
      </div>
    );
  }

  const placed = scene.shapes.filter((s) => s.slot).length, drawn = scene.shapes.filter((s) => s.keys?.length).length;
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-hairline-strong bg-parchment/60 p-2.5">
      {title}
      <p className="text-[12px] text-ink-48">
        {orbit.tower ? `${orbit.tower.floors} floors measured · ${placed} units placed on the building · ` : ""}
        {drawn} {drawn === 1 ? "shape" : "shapes"} drawn frame by frame. Turn it with the bar on the map, then draw or move an outline on any frame: frames in between follow.
      </p>
      {orbit.tower ? (
        <p className="text-[12px] text-ink-48">{orbit.frames} frames (measured with the building)</p>
      ) : (
        <Field label="Steps" help="How many angles the building turns through in one full turn. More is smoother but needs more drawing." placeholder="e.g. 36" value={String(orbit.frames)} onCommit={setSteps} hint="How finely it turns. Drawn frames move with it." />
      )}
      <p className="truncate text-[12px] text-ink-48" title={orbit.video}>{orbit.video}</p>
      <div className="flex gap-2">
        <label className={`${BUTTON} flex-1 ${busy ? "opacity-50" : ""}`}>
          {busy ? "Adding…" : "Replace video"}
          {fileInput(replace)}
        </label>
        <button
          type="button"
          className={`${BUTTON} ${confirm ? "border-danger bg-danger/10 text-danger" : ""}`}
          onClick={() => (confirm ? remove() : setConfirm(true))}
          onBlur={() => setConfirm(false)}
          title="Back to a still image; shapes keep their first outline"
        >
          {confirm ? "Sure?" : "Remove"}
        </button>
      </div>
    </div>
  );
}
