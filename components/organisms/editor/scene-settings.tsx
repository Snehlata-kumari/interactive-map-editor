"use client";

import { ImageUp, Layers, Plus, Table2, Trash2 } from "lucide-react";
import { useState } from "react";
import { IDENTITY } from "@/lib/affine";
import { slugify, uploadImage } from "@/lib/scene-image";
import { sidesAfter } from "@/lib/scene-sides";
import type { Project, Scene } from "@/lib/types";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { BUTTON, DANGER_BUTTON, DANGER_BUTTON_ARMED } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { Section } from "@/components/molecules/section";
import { Modal } from "@/components/organisms/common/modal";
import { DayNightField } from "./day-night-field";
import { OrbitField } from "./orbit-field";
import { PlotDetails } from "./plot-details";
import { SceneFiltersSection } from "./scene-filters-section";
import { SceneLookSection } from "./scene-look-section";
import { SceneVideoField } from "./scene-video-field";
import { SidesField } from "./sides-field";

interface Props {
  project: Project;
  scene: Scene;
  onSelectScene: (id: string) => void;
  onChange: (project: Project) => void;
  onStatus: (message: string, error?: boolean) => void;
}

/** The open scene's settings: what the inspector shows with nothing selected.
 *  Key it by scene id, so nothing half-done carries over. */
export function SceneSettings({ project, scene, onSelectScene, onChange, onStatus }: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const setScene = (patch: Partial<Scene>) =>
    onChange({ ...project, scenes: project.scenes.map((s) => (s.id === scene.id ? { ...s, ...patch } : s)) });

  const replaceImage = async (file: File) => {
    try {
      const { src, width, height } = await uploadImage(file);
      if (Math.abs(width / height - scene.width / scene.height) > 0.01) {
        onStatus("Different aspect ratio than the old image — shapes may need re-aligning", true);
      }
      setScene({ image: src, width, height });
    } catch (e) {
      onStatus((e as Error).message, true);
    }
  };

  /** The reference image: same area with the plots marked, used only for tracing. */
  const setPlottingImage = async (file: File) => {
    try {
      const { src, width, height } = await uploadImage(file);
      // Replacing keeps the alignment; a first upload assumes the same framing.
      setScene({ trace: { image: src, width, height, transform: scene.trace?.transform ?? IDENTITY } });
      const sameShape = Math.abs(width / height - scene.width / scene.height) < 0.01;
      onStatus(
        sameShape
          ? "Reference image added — check the Overlay view; use Place reference… to line it up"
          : "Reference image added. It has a different shape from your image — use Place reference… to line it up",
        !sameShape,
      );
    } catch (e) {
      onStatus((e as Error).message, true);
    }
  };

  /** Rename a scene and every link / startScene pointing at it. */
  const renameScene = (newId: string) => {
    const id = slugify(newId);
    if (id === scene.id) return;
    if (project.scenes.some((s) => s.id === id)) return onStatus(`Scene "${id}" already exists`, true);
    onChange({
      ...project,
      startScene: project.startScene === scene.id ? id : project.startScene,
      scenes: project.scenes.map((s) => ({
        ...sidesAfter(s, scene.id, id),
        id: s.id === scene.id ? id : s.id,
        shapes: s.shapes.map((sh) => (sh.link === scene.id ? { ...sh, link: id } : sh)),
      })),
    });
    onSelectScene(id);
  };

  const deleteScene = () => {
    const scenes = project.scenes.filter((s) => s.id !== scene.id);
    onChange({
      ...project,
      startScene: project.startScene === scene.id ? (scenes[0]?.id ?? "") : project.startScene,
      scenes: scenes.map((s) => ({
        ...sidesAfter(s, scene.id),
        shapes: s.shapes.map((sh) => (sh.link === scene.id ? { ...sh, link: undefined } : sh)),
      })),
    });
    if (scenes[0]) onSelectScene(scenes[0].id);
  };

  return (
    <>
      <Section title="Scene">
        <Field label="Title" help="This picture’s name, shown to visitors in the scene list and as a heading." placeholder="e.g. Phase 1" value={scene.title} onCommit={(title) => setScene({ title })} />
        <Field label="URL name" help="The scene’s address and id. Letters, numbers and dashes. Changing it breaks links that point to the old name." placeholder="e.g. phase-1" value={scene.id} onCommit={renameScene} hint={`/scene/${scene.id}`} />
        <p className="truncate text-[12px] text-ink-48" title={scene.image}>
          {scene.width}×{scene.height}px · {scene.image.split("/").pop()}
        </p>
        <div className="flex gap-2">
          <label className={`${BUTTON} flex-1`}>
            <ImageUp className="size-3.5" aria-hidden />
            Replace image
            <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && replaceImage(e.target.files[0]).finally(() => (e.target.value = ""))} />
          </label>
          <ConfirmButton label={`Delete the scene ${scene.title}`} confirmText="Delete scene?" onConfirm={deleteScene} className={DANGER_BUTTON} armedClassName={DANGER_BUTTON_ARMED}>
            <Trash2 className="size-3.5" aria-hidden />
            Delete
          </ConfirmButton>
        </div>
      </Section>
      <SceneLookSection project={project} scene={scene} onChange={onChange} />
      <SceneFiltersSection project={project} scene={scene} onChange={onChange} />
      <Section title="Views & video" defaultOpen>
        <SidesField project={project} scene={scene} onChange={onChange} onStatus={onStatus} />
        <DayNightField films={scene.films} onChange={(films) => setScene({ films })} onStatus={onStatus} />
        {!scene.orbit && <SceneVideoField video={scene.video} onChange={(video) => setScene({ video })} onStatus={onStatus} />}
        <OrbitField scene={scene} onChange={setScene} onStatus={onStatus} />
      </Section>
      <Section title="Tracing & area data">
        <div className="space-y-2 rounded-lg border border-dashed border-hairline-strong bg-parchment/60 p-2.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Layers className="size-3.5 text-ink-48" aria-hidden />
            Reference image
          </span>
          {scene.trace ? (
            <>
              <p className="text-[12px] break-all text-ink-48">
                {scene.trace.image} · {scene.trace.width}×{scene.trace.height}px
              </p>
              <div className="flex gap-2">
                <label className={`${BUTTON} flex-1`}>
                  Replace
                  <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && setPlottingImage(e.target.files[0]).finally(() => (e.target.value = ""))} />
                </label>
                <button type="button" className={BUTTON} onClick={() => setScene({ trace: undefined })}>
                  Remove
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[12px] leading-snug text-ink-48">A CAD export or render of the same area with the areas marked. You place it over the image to trace from; visitors never see it.</p>
              <label className={`${BUTTON} w-full`}>
                <Plus className="size-3.5" aria-hidden />
                Add reference image
                <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && setPlottingImage(e.target.files[0]).finally(() => (e.target.value = ""))} />
              </label>
            </>
          )}
        </div>
        <button type="button" className={`${BUTTON} w-full`} onClick={() => setDetailsOpen(true)} title="Excel of area details by area ID → this project + Contentful">
          <Table2 className="size-3.5" aria-hidden />
          Area details (Excel → Contentful)
        </button>
        {detailsOpen && (
          <Modal onClose={() => setDetailsOpen(false)}>
            <PlotDetails project={project} scene={scene} onChange={onChange} onStatus={onStatus} onClose={() => setDetailsOpen(false)} />
          </Modal>
        )}
      </Section>
    </>
  );
}
