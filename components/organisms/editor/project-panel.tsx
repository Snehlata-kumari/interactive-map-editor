"use client";

import { FolderOpen, ImageUp, Plus, RotateCw, X } from "lucide-react";
import { useState } from "react";
import { sceneName } from "@/lib/scene-tree";
import type { Category, Project, Scene } from "@/lib/types";
import { Spinner } from "@/components/atoms/spinner";
import { BUTTON, ICON_ACTION_DANGER, INPUT, ROW } from "@/components/atoms/styles";
import { Field } from "@/components/molecules/field";
import { LabelTip } from "@/components/molecules/label-tip";
import { slugify, uploadImage, uploadOrbitVideo } from "@/lib/scene-image";
import { IconPicker } from "./icon-picker";
import { SceneTree } from "./scene-tree";
import { PlotLook } from "./plot-look";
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
  /** The open scene's shapes, under the scene tree. */
  layers: React.ReactNode;
}

/** Enter / Space on a focused file label opens its file picker. */
const pickFile = (e: React.KeyboardEvent<HTMLLabelElement>) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  e.currentTarget.querySelector("input")?.click();
};

/** Left panel: the scenes and the open one's layers, or the project's settings. */
export function ProjectPanel({ project, sceneId, onSelectScene, onChange, onPlaceGroup, onStatus, onProjects, onShow, layers }: Props) {
  // Groups of pins have their own section.
  const own = project.categories.filter((c) => !isGroup(c) && !(project.contract && c.id.includes(":")));
  const scene = project.scenes.find((s) => s.id === sceneId);
  const [tab, setTab] = useState<"scenes" | "project">("scenes");
  const [uploading, setUploading] = useState(false);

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
      {tab === "scenes" && (
        <div {...tabPanelProps("project", "scenes")} className="animate-fade flex min-h-0 flex-1 flex-col">
          <SceneTree project={project} sceneId={sceneId} onSelect={onSelectScene} />
          <div className="border-b border-hairline px-2 pb-2">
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
          </div>
          {layers}
        </div>
      )}
      {tab === "project" && (
      <div {...tabPanelProps("project", "project")} className="animate-fade flex min-h-0 flex-1 flex-col overflow-y-auto">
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
      )}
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
