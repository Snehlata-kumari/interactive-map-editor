"use client";

import { FolderOpen, ImageUp, Layers, Plus, RotateCw, Table2, Trash2, X } from "lucide-react";
import { useState } from "react";
import { IDENTITY } from "@/lib/affine";
import { sceneName } from "@/lib/scene-tree";
import { imageUrl } from "@/lib/browser-store";
import type { Category, Project, Scene } from "@/lib/types";
import { Spinner } from "@/components/atoms/spinner";
import { BUTTON, ICON_ACTION_DANGER, INPUT, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { slugify, uploadImage, uploadOrbitVideo } from "@/lib/scene-image";
import { IconPicker } from "./icon-picker";
import { SceneFiltersSection } from "./scene-filters-section";
import { SceneLookSection } from "./scene-look-section";
import { PlotDetails } from "./plot-details";
import { PlotLook } from "./plot-look";
import { DayNightField } from "./day-night-field";
import { sidesAfter } from "@/lib/scene-sides";
import { SidesField } from "./sides-field";
import { SceneVideoField } from "./scene-video-field";
import { OrbitField } from "./orbit-field";
import { Modal } from "@/components/organisms/common/modal";
import { Section } from "@/components/molecules/section";
import { Menu, MENU_ITEM } from "@/components/molecules/menu";
import { Select } from "@/components/molecules/select";
import { PanelTabs, tabPanelProps } from "@/components/molecules/panel-tabs";
import { isGroup } from "@/lib/amenities";
import { AmenitiesSection } from "./amenities-section";
import { FilterColoursSection } from "./filter-colours-section";
import { RoutesSection } from "./routes-section";
import { LayoutSection } from "./layout-section";
import { TemplateSection } from "./template-section";

interface Props {
  project: Project;
  sceneId?: string;
  onSelectScene: (id: string) => void;
  onChange: (project: Project) => void;
  /** Start placing pins of a group on the image. */
  onPlaceGroup: (groupId: string) => void;
  onStatus: (message: string, error?: boolean) => void;
  /** Opens the Projects dialog (new / open). */
  onProjects: () => void;
  /** Select an outline (or just a scene) the template checks point at. */
  onShow: (scene: string, shape?: string) => void;
}

/** Enter / Space on a focused file label opens its file picker. */
const pickFile = (e: React.KeyboardEvent<HTMLLabelElement>) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  e.currentTarget.querySelector("input")?.click();
};

/** Left panel: project settings, scenes, categories. */
export function ProjectPanel({ project, sceneId, onSelectScene, onChange, onPlaceGroup, onStatus, onProjects, onShow }: Props) {
  // Groups of pins have their own section.
  const own = project.categories.filter((c) => !isGroup(c) && !(project.contract && c.id.includes(":")));
  const scene = project.scenes.find((s) => s.id === sceneId);
  const [tab, setTab] = useState<"scenes" | "project">("scenes");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [query, setQuery] = useState("");

  // A short list is quicker to scan than to search.
  const searchable = project.scenes.length > 8;
  const wanted = searchable ? query.trim().toLowerCase() : "";
  const listed = wanted ? project.scenes.filter((s) => `${s.title} ${s.id}`.toLowerCase().includes(wanted)) : project.scenes;
  const repeated = new Set(project.scenes.map((s) => s.title).filter((t, i, all) => all.indexOf(t) !== i));

  const setScene = (patch: Partial<Scene>) =>
    onChange({ ...project, scenes: project.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)) });

  /** A new scene from an image, or from a turning-building video (`turning`). */
  const addScene = async (file: File, turning = false) => {
    setUploading(true);
    try {
      let id = slugify(file.name);
      while (project.scenes.some((s) => s.id === id)) id += "-2";
      const title = file.name.replace(/\.[^.]+$/, "");
      let added: Scene;
      if (turning) {
        const { video, frames, image, width, height } = await uploadOrbitVideo(file);
        added = { id, title, image, width, height, orbit: { video, frames }, shapes: [] };
      } else {
        const { src, width, height } = await uploadImage(file);
        added = { id, title, image: src, width, height, shapes: [] };
      }
      onChange({
        ...project,
        startScene: project.scenes.some((s) => s.id === project.startScene) ? project.startScene : id,
        scenes: [...project.scenes, added],
      });
      setQuery("");
      onSelectScene(id);
      onStatus(
        turning
          ? `Turning scene "${title}" added — turn it with the bar on the map and draw floors / units on any frame`
          : `Scene "${title}" added — link to it from a shape's "Opens scene"`,
      );
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setUploading(false);
    }
  };

  const replaceImage = async (file: File) => {
    try {
      const { src, width, height } = await uploadImage(file);
      if (scene && Math.abs(width / height - scene.width / scene.height) > 0.01) {
        onStatus("Different aspect ratio than the old image — shapes may need re-aligning", true);
      }
      setScene({ image: src, width, height });
    } catch (e) {
      onStatus((e as Error).message, true);
    }
  };

  /** The reference image: same area with the plots marked, used only for tracing. */
  const setPlottingImage = async (file: File) => {
    if (!scene) return;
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
    if (!scene || id === scene.id) return;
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
    if (!scene) return;
    const scenes = project.scenes.filter((s) => s.id !== scene.id);
    onChange({
      ...project,
      startScene: project.startScene === scene.id ? (scenes[0]?.id ?? "") : project.startScene,
      scenes: scenes.map((s) => ({
        ...sidesAfter(s, scene.id),
        shapes: s.shapes.map((sh) => (sh.link === scene.id ? { ...sh, link: undefined } : sh)),
      })),
    });
    setConfirmDelete(false);
    if (scenes[0]) onSelectScene(scenes[0].id);
  };

  const setCategory = (id: string, patch: Partial<Category>) =>
    onChange({ ...project, categories: project.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  const addCategory = () => {
    let n = project.categories.length + 1;
    while (project.categories.some((c) => c.id === `category-${n}`)) n++;
    const palette = ["#22c55e", "#ef4444", "#f59e0b", "#3b82f6", "#a855f7", "#14b8a6", "#ec4899"];
    onChange({
      ...project,
      categories: [...project.categories, { id: `category-${n}`, label: `Category ${n}`, color: palette[(n - 1) % palette.length] }],
    });
  };

  const removeCategory = (id: string) =>
    onChange({
      ...project,
      categories: project.categories.filter((c) => c.id !== id),
      scenes: project.scenes.map((s) => ({
        ...s,
        shapes: s.shapes.map((sh) => (sh.category === id ? { ...sh, category: undefined } : sh)),
      })),
    });

  return (
    <aside aria-label="Project" className="flex w-[272px] shrink-0 flex-col border-r border-hairline bg-surface">
      <PanelTabs
        tabs={[
          { id: "scenes", label: "Scenes", badge: project.scenes.length },
          { id: "project", label: "Project" },
        ]}
        value={tab}
        onChange={setTab}
        prefix="project"
        label="Project panel"
      />
      <div key={tab} {...tabPanelProps("project", tab)} className="animate-fade flex min-h-0 flex-1 flex-col overflow-y-auto">
      {tab === "project" && (<>
      <Section title="Project">
        <Field label="Title" help="The project’s name, shown at the top of the editor and on the site." placeholder="e.g. Marina Residences" value={project.title} onCommit={(title) => onChange({ ...project, title })} />
        <label className={ROW}>
          <LabelTip label="Start scene" help="The picture visitors see first. Every other picture is reached by clicking through." />
          <Select
            value={project.startScene}
            disabled={project.scenes.length === 0}
            placeholder="No scenes yet"
            onChange={(v) => onChange({ ...project, startScene: v })}
            options={project.scenes.map((s) => ({ value: s.id, label: sceneName(project.scenes, s) }))}
          />
        </label>
      </Section>

      </>)}

      {tab === "scenes" && (<>
      <section className="space-y-2 border-b border-hairline p-2">
        {searchable && (
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search scenes…" aria-label="Search scenes" autoComplete="off" spellCheck={false} className={INPUT} />
        )}
        {wanted && (
          <p role="status" className="px-1 text-[12px] text-ink-48">
            {listed.length ? `${listed.length} of ${project.scenes.length} scenes` : "No scenes match"}
          </p>
        )}
        <ul className="max-h-[min(28vh,240px)] space-y-0.5 overflow-y-auto pr-0.5">
          {listed.map((s) => {
            const on = s.id === sceneId;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onSelectScene(s.id)}
                  aria-current={on ? "true" : undefined}
                  className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-1.5 text-left ${on ? "bg-selected shadow-[inset_0_0_0_1px_rgba(8,114,201,0.35)]" : "hover:bg-black/5"}`}
                >
                  <span className="relative h-9 w-12 shrink-0 overflow-hidden rounded-md bg-parchment shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl(s.image)} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-xs ${on ? "font-semibold text-action-focus" : "font-medium text-ink"}`}>{s.title}</span>
                    <span className="block truncate text-[12px] text-ink-48">
                      {repeated.has(s.title) && `${s.id} · `}
                      {s.shapes.length} {s.shapes.length === 1 ? "shape" : "shapes"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Menu
          label="Add scene"
          align="left"
          width="w-64"
          triggerClass={`${BUTTON} w-full ${uploading ? "pointer-events-none opacity-60" : ""}`}
          trigger={uploading ? <><Spinner className="size-3.5" />Uploading…</> : <><Plus className="size-3.5" aria-hidden />Add scene</>}
        >
          <label tabIndex={0} onKeyDown={pickFile} className={MENU_ITEM}>
            <ImageUp className="size-4 shrink-0 text-ink-48" aria-hidden />
            <span>
              <span className="block font-medium">From an image…</span>
              <span className="block text-ink-48">Masterplan, floor plan or render</span>
            </span>
            <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => e.target.files?.[0] && addScene(e.target.files[0]).finally(() => (e.target.value = ""))} />
          </label>
          <label tabIndex={0} onKeyDown={pickFile} className={MENU_ITEM}>
            <RotateCw className="size-4 shrink-0 text-ink-48" aria-hidden />
            <span>
              <span className="block font-medium">From a turning video…</span>
              <span className="block text-ink-48">Visitors turn it by dragging</span>
            </span>
            <input type="file" accept="video/mp4,video/webm" hidden disabled={uploading} onChange={(e) => e.target.files?.[0] && addScene(e.target.files[0], true).finally(() => (e.target.value = ""))} />
          </label>
        </Menu>
      </section>

      {scene && (
        <div key={scene.id}>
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
              <button
                type="button"
                className={`${BUTTON} ${confirmDelete ? "border-danger bg-danger/10 text-danger" : ""}`}
                onClick={() => (confirmDelete ? deleteScene() : setConfirmDelete(true))}
                onBlur={() => setConfirmDelete(false)}
              >
                <Trash2 className="size-3.5" aria-hidden />
                {confirmDelete ? "Sure?" : "Delete"}
              </button>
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
          <Section title="Tracing & plot data">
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
                  <p className="text-[12px] leading-snug text-ink-48">A CAD export or render of the same area with the plots marked. You place it over the image to trace from; visitors never see it.</p>
                  <label className={`${BUTTON} w-full`}>
                    <Plus className="size-3.5" aria-hidden />
                    Add reference image
                    <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && setPlottingImage(e.target.files[0]).finally(() => (e.target.value = ""))} />
                  </label>
                </>
              )}
            </div>
            <button type="button" className={`${BUTTON} w-full`} onClick={() => setDetailsOpen(true)} title="Excel of plot details by hotspot ID → this project + Contentful">
              <Table2 className="size-3.5" aria-hidden />
              Plot details (Excel → Contentful)
            </button>
            {detailsOpen && (
              <Modal onClose={() => setDetailsOpen(false)}>
                <PlotDetails project={project} scene={scene} onChange={onChange} onStatus={onStatus} onClose={() => setDetailsOpen(false)} />
              </Modal>
            )}
          </Section>
        </div>
      )}

      </>)}

      {tab === "project" && (<>
      <PlotLook project={project} sceneId={sceneId} onChange={onChange} />

      <TemplateSection project={project} onChange={onChange} onShow={onShow} />

      <LayoutSection project={project} onChange={onChange} />

      <AmenitiesSection project={project} scene={scene} onChange={onChange} onPlace={onPlaceGroup} onStatus={onStatus} />
      <RoutesSection project={project} onChange={onChange} />
      <FilterColoursSection project={project} onChange={onChange} />

      {(!project.contract || own.length > 0) && (
      <Section title="Categories">
        <p className="text-[12px] leading-snug text-ink-48">A colour and legend entry, e.g. Available / Sold. Visitors can filter by them. The round button sets the icon its pins show.</p>
        {own.map((c) => (
          <div key={c.id} className="flex items-center gap-1.5">
            <input type="color" aria-label={`Colour for ${c.label}`} value={c.color} onChange={(e) => setCategory(c.id, { color: e.target.value })} className="h-8 w-8 shrink-0 cursor-pointer rounded border border-hairline" />
            <CategoryLabel category={c} onCommit={(label) => setCategory(c.id, { label })} />
            <IconPicker value={c.icon} color={c.color} size={32} align="right" onChange={(icon) => setCategory(c.id, { icon })} onStatus={onStatus} />
            <button type="button" className={ICON_ACTION_DANGER} onClick={() => removeCategory(c.id)} aria-label={`Remove ${c.label}`}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        <button type="button" className={`${BUTTON} w-full`} onClick={addCategory}><Plus className="size-3.5" aria-hidden />Add category</button>
      </Section>
      )}

      <div className="p-3">
        <button type="button" className={`${BUTTON} w-full`} onClick={onProjects}>
          <FolderOpen className="size-3.5" aria-hidden />
          Create or open a project
        </button>
      </div>
      </>)}
      </div>
    </aside>
  );
}

function CategoryLabel({ category, onCommit }: { category: Category; onCommit: (label: string) => void }) {
  const [draft, setDraft] = useState(category.label);
  return (
    <input
      aria-label="Category name"
      placeholder="e.g. Available"
      className={INPUT}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== category.label && onCommit(draft)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
