"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { ImageUp, X } from "lucide-react";
import { useState } from "react";
import { BUTTON, HINT, ICON_ACTION_DANGER, INPUT } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { slugify, uploadImage } from "@/lib/scene-image";
import { type Side, sideLabel, withSides } from "@/lib/scene-sides";
import { sceneName } from "@/lib/scene-tree";
import type { Project, Scene } from "@/lib/types";

/** Scene settings: "Front / back view". Each side is a scene of its own (picture,
 *  areas, video); visitors switch between them with buttons at the bottom. */
export function SidesField({ project, scene, onChange, onStatus }: {
  project: Project;
  scene: Scene;
  onChange: (project: Project) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const joined = (scene.angles?.length ?? 0) > 1;
  const sides: Side[] = joined ? scene.angles! : [{ label: "Front View", scene: scene.id }];
  const next = sideLabel(sides);
  const set = (list: Side[], from = project) => onChange(withSides(from, scene.id, list));
  const free = project.scenes.filter((s) => !sides.some((a) => a.scene === s.id));

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { src, width, height } = await uploadImage(file);
      const base = `${scene.id}-${slugify(next)}`;
      let id = base;
      for (let n = 2; project.scenes.some((s) => s.id === id); n++) id = `${base}-${n}`;
      const added: Scene = { id, title: `${scene.title} · ${next}`, image: src, width, height, shapes: [], look: scene.look, style: scene.style, colorBy: scene.colorBy, filters: scene.filters };
      set([...sides, { label: next, scene: id }], { ...project, scenes: project.scenes.flatMap((s) => (s.id === scene.id ? [s, added] : [s])) });
      onStatus(`${next} added as a scene of its own: open it in the list to draw its areas or add its video.`);
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
        <Checkbox
          checked={joined || opened}
          disabled={busy}
          onCheckedChange={(isOn) => {
            setOpened(isOn === true);
            if (!isOn === true && joined) set([]);
          }}
        />
        Front / back view
      </label>
      {(joined || opened) && (
        <>
          <ul className="space-y-1.5">
            {sides.map((side, i) => {
              const of = project.scenes.find((s) => s.id === side.scene);
              return (
                <li key={side.scene} className="flex items-center gap-1.5">
                  <input
                    className={INPUT}
                    aria-label={`Name of side ${i + 1}`}
                    value={side.label}
                    disabled={!joined}
                    onChange={(e) => set(sides.map((s, n) => (n === i ? { ...s, label: e.target.value } : s)))}
                  />
                  <span className="w-24 shrink-0 truncate text-[12px] text-ink-48" title={of?.title}>{side.scene === scene.id ? "This scene" : (of?.title ?? side.scene)}</span>
                  {joined && side.scene !== scene.id && (
                    <button type="button" className={ICON_ACTION_DANGER} aria-label={`Take off ${side.label}`} title="Take off (the scene stays)" onClick={() => { setOpened(true); set(sides.filter((_, n) => n !== i)); }}>
                      <X className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <label className={`${BUTTON} w-full ${busy ? "opacity-50" : ""}`}>
            <ImageUp className="size-3.5" aria-hidden />
            {busy ? "Adding…" : `Upload the ${next.toLowerCase()}…`}
            <input type="file" accept="image/*" aria-label="Picture of the next side" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0]).finally(() => (e.target.value = ""))} />
          </label>
          {free.length > 0 && (
            <Select aria-label="Use a scene as the next side" value="" placeholder="…or use a scene you have" options={free.map((s) => ({ value: s.id, label: sceneName(project.scenes, s) }))} onChange={(id) => set([...sides, { label: next, scene: id }])} />
          )}
          <p className={HINT}>Visitors switch sides with buttons at the bottom (POC site). Link an area to any one side: the others open from there.</p>
        </>
      )}
    </div>
  );
}
