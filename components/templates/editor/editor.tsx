"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Copy, ExternalLink, FilePlus2, FolderOpen, Image as ImageIcon, Keyboard, Layers, ListChecks, Maximize2, PanelLeft, PanelRight, Pentagon, Redo2, Save, Tag, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { placeholderFor, placeholdersAfter } from "@/lib/progress";
import { groupPin } from "@/lib/amenities";
import { routeSettings } from "@/contract/routes.ts";
import { attachAll, isRoute, newRoute } from "@/lib/routes";
import { applyAffine, composeAffine, fitAffine, fromPlacement, IDENTITY, invertAffine, type Placement, toPlacement } from "@/lib/affine";
import { autoAlign, placementWarning } from "@/lib/auto-align";
import { publish, publishSetup } from "@/lib/publish";
import { backupJson, editorStorage, isPublished, restoreImages, saveProject } from "@/lib/browser-store";
import { generateFromReference, type GenerateMode } from "@/lib/generate";
import { centroid, pointInPolygon, round2 } from "@/lib/geometry";
import { formatId, parseId, parseIdList, readingOrder } from "@/lib/ids";
import { copyToFloor, type FloorTarget } from "@/lib/copy-floors";
import { sceneHref, sceneName, shapeColor } from "@/lib/scene-tree";
import { sceneSvg, scenePaths } from "@/lib/svg-export";
import { applyBox, parseSvg } from "@/lib/svg-import";
import { DEFAULT_DETECT, detectByComparison, detectRegions, type DetectOptions } from "@/lib/trace";
import type { Affine, Category, Point, Project, Scene, Shape, ShapeKind, TraceImage, WarpKind } from "@/lib/types";
import { mapperError, MIN_POINTS, traceMapper } from "@/lib/warp";
import { FloatingTools, TOOL_ICONS, TOOLS } from "@/components/organisms/editor/floating-tools";
import { Modal } from "@/components/organisms/common/modal";
import { TopBar } from "@/components/organisms/editor/top-bar";
import { Kbd } from "@/components/atoms/kbd";
import { Toast } from "@/components/molecules/toast";
import { Select } from "@/components/molecules/select";
import { BUTTON, PRIMARY_BUTTON, SEGMENT, SEGMENTED, SEGMENT_ON } from "@/components/atoms/styles";
import { OrbitTurn } from "@/components/molecules/orbit-turn";
import { OrbitVideo } from "@/components/molecules/orbit-video";
import { combineTurning, outlineAt, placeOnOrbit, setOutline } from "@/lib/orbit-shapes";
import { type AligningState, type AlignState, type Detection, EditorCanvas, type ImageView, plottingSource, type Rect, sceneSource, type Tool } from "@/components/organisms/editor/canvas";
import { JsonEditor, type JsonScope } from "@/components/organisms/editor/json-editor";
import { ReferencePanel } from "@/components/organisms/editor/reference-panel";
import { createStore, type LinkedCursor, ReferencePane, type SceneView } from "@/components/organisms/editor/reference-pane";
import { ProjectPanel } from "@/components/organisms/editor/project-panel";
import { SceneFacilities } from "@/components/organisms/editor/scene-facilities";
import { ShapePanel } from "@/components/organisms/editor/shape-panel";
import { DEFAULT_NUMBERING, DetectPanel, GeneratePanel, idAt, type Numbering, NumberPanel, WandPanel } from "@/components/organisms/editor/tool-panels";
import { useHistory } from "@/lib/use-history";
import { type Command, CommandPalette } from "@/components/organisms/editor/command-palette";
import { ShortcutsDialog } from "@/components/organisms/editor/shortcuts-dialog";
import { useModKey } from "@/lib/use-mod-key";
import { useRouter } from "next/navigation";
import { CopyFloorsDialog } from "@/components/organisms/editor/copy-floors-dialog";
import { AreaSheetDialog } from "@/components/organisms/editor/area-sheet-dialog";
import { ConnectApiDialog } from "@/components/organisms/editor/connect-api-dialog";
import { LandmarkSheetDialog } from "@/components/organisms/editor/landmark-sheet-dialog";
import { PinPanel } from "@/components/organisms/editor/pin-panel";
import { UnitSheetDialog } from "@/components/organisms/editor/unit-sheet-dialog";
import { ProgressDialog } from "@/components/organisms/editor/progress-dialog";
import { GuideDialog } from "@/components/organisms/editor/guide-dialog";
import { NextSteps } from "@/components/organisms/editor/next-steps";
import type { StepTarget } from "@/lib/next-steps";
import { useNextSteps } from "@/lib/use-next-steps";
import { ProjectsDialog } from "@/components/organisms/editor/projects-dialog";

const GUIDE_SEEN = "editor-guide-seen";

/** What each Generate kind is called in messages. */
const GENERATE_NOUN: Record<GenerateMode, string> = { areas: "areas", plots: "plots", lines: "lines", amenities: "amenities" };

/**
 * Hands out ids for new shapes: the pasted list's unused ids first (list
 * mode), then the pattern, continuing after the highest number already used.
 * Never returns an id already in the scene.
 */
function idSupply(scene: Scene, numbering: Numbering) {
  const used = new Set(scene.shapes.map((s) => s.id));
  const list = numbering.source === "list" ? parseIdList(numbering.list).filter((id) => !used.has(id)) : [];
  const step = numbering.step || 1;
  let n = numbering.start - step;
  for (const id of used) {
    const num = parseId(numbering.pattern, id);
    if (num !== null && num > n) n = num;
  }
  return (preferred?: string) => {
    let id = preferred && !used.has(preferred) ? preferred : list.shift();
    while (!id || used.has(id)) id = formatId(numbering.pattern, (n += step));
    used.add(id);
    return id;
  };
}

/** Rename one shape; if another shape already has that id, they swap. */
function renameWithSwap(shapes: Shape[], fromId: string, toId: string, setLabel: boolean): Shape[] {
  return shapes.map((s) => {
    if (s.id === fromId) return { ...s, id: toId, label: setLabel || s.label === fromId ? toId : s.label };
    if (s.id === toId) return { ...s, id: fromId, label: s.label === toId ? fromId : s.label };
    return s;
  });
}

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

export function Editor({ initialProject, initialVersion, initialSceneId }: { initialProject: Project; initialVersion?: string; initialSceneId?: string }) {
  // Every edit keeps routes on the places they join (lib/routes.ts).
  const history = useHistory<Project>(initialProject, attachAll);
  const project = history.value;
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initialProject));
  const json = useMemo(() => JSON.stringify(project), [project]);
  const dirty = json !== savedJson;

  const [sceneId, setSceneId] = useState(
    (initialSceneId && initialProject.scenes.some((s) => s.id === initialSceneId) ? initialSceneId : initialProject.startScene) ||
      initialProject.scenes[0]?.id ||
      "",
  );
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0];
  // Orbit scenes: the frame asked for (turn bar) and the one on screen; units
  // with a slot are drawn where the building shows them on that frame, other
  // shapes at their outline for it (keys) — and edits become that outline.
  const [orbitAt, setOrbitAt] = useState({ scene: "", want: 0, shown: 0 });
  const orbitWant = orbitAt.scene === scene?.id ? orbitAt.want : 0;
  const orbitShown = orbitAt.scene === scene?.id ? orbitAt.shown : 0;
  const turnTo = (want: number) => scene && setOrbitAt((a) => ({ scene: scene.id, want, shown: a.scene === scene.id ? a.shown : 0 }));
  const canvasScene = useMemo(
    () => (scene?.orbit ? { ...scene, shapes: placeOnOrbit(scene.orbit, scene.shapes, orbitShown) } : scene),
    [scene, orbitShown],
  );
  // Keep the open scene in the address, so a reload comes back to it.
  const openSceneId = scene?.id;
  useEffect(() => {
    if (!openSceneId) return;
    const url = new URL(window.location.href);
    url.searchParams.set("scene", openSceneId);
    window.history.replaceState(window.history.state, "", url);
  }, [openSceneId]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  // With a plotting image, "compare" is the mode that works on render + lines.
  const [traceOptions, setTraceOptions] = useState<DetectOptions>(() =>
    initialProject.scenes.some((s) => s.trace) ? { ...DEFAULT_DETECT, mode: "compare", closeGaps: 3, rectangles: true } : DEFAULT_DETECT,
  );
  const [numbering, setNumberingState] = useState<Numbering>(DEFAULT_NUMBERING);
  const nextNumber = useRef(0); // synchronous copy of numbering.next, for fast sweeps
  const [showLabels, setShowLabels] = useState(true);
  const [align, setAlign] = useState<AlignState | null>(null);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [detectLimit, setDetectLimit] = useState<Rect | null>(null);
  const [detectBusy, setDetectBusy] = useState(false);
  // Two-image workflow: which image is shown, and which one tracing reads.
  // Side by side by default: on top of each other, it's hard to tell which
  // image a misplaced plot comes from.
  const [imageView, setImageView] = useState<ImageView>("side");
  const sideBySide = imageView === "side";
  /** After picking a matching point, go back to comparing (side by side stays put). */
  const showCompare = () => setImageView((v) => (v === "side" ? v : "overlay"));
  const linkedCursor = useMemo(() => createStore<LinkedCursor>(null), []);
  const sceneView = useMemo(() => createStore<SceneView>(null), []);
  const [traceFrom, setTraceFrom] = useState<"plotting" | "development">("plotting");
  const [aligning, setAligning] = useState<AligningState | null>(null);
  const [jsonScope, setJsonScope] = useState<JsonScope | null>(null);
  const [autoAligning, setAutoAligning] = useState<string | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [facilitiesOpen, setFacilitiesOpen] = useState(false);
  const [areaSheetOpen, setAreaSheetOpen] = useState(false);
  const [unitSheetOpen, setUnitSheetOpen] = useState(false);
  const [landmarkSheetOpen, setLandmarkSheetOpen] = useState(false);
  /** The group new pins get ("" = none). */
  const [pinGroup, setPinGroup] = useState("");
  const [connectApiOpen, setConnectApiOpen] = useState(false);
  /** The kinds to generate — several at once is fine (areas + amenity icons…). */
  const [generateModes, setGenerateModes] = useState<GenerateMode[]>(["areas"]);
  const [plotPrefix, setPlotPrefix] = useState("");
  /** What the orange results came from, for the wording ("11 areas", "42 shapes"). */
  const [generatedNoun, setGeneratedNoun] = useState<string>("plots");
  const [generating, setGenerating] = useState<GenerateMode | null>(null);
  /** Categories that come with generated shapes (amenity types), added with them. */
  const [generatedCategories, setGeneratedCategories] = useState<Category[]>([]);
  const lastSample = useRef<Point | null>(null);
  const detectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; n: number } | null>(null);
  const [status, setStatus] = useState<{ message: string; error: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [copyingFloors, setCopyingFloors] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // A first visit starts with what the editor is for.
  useEffect(() => {
    const t = setTimeout(() => !localStorage.getItem(GUIDE_SEEN) && setGuideOpen(true), 0);
    return () => clearTimeout(t);
  }, []);
  const checklist = useNextSteps(project, scene, dirty, initialProject.title);
  const { markSaved } = checklist;
  const closeGuide = () => {
    localStorage.setItem(GUIDE_SEEN, "1");
    setGuideOpen(false);
  };
  const router = useRouter();
  /** What ⌘K lists, taken when it opens; null = closed. */
  const [search, setSearch] = useState<Command[] | null>(null);
  const mod = useModKey();

  const say = useCallback((message: string, error = false) => setStatus({ message, error }), []);
  useEffect(() => {
    // Errors stay until dismissed: they often say what to do next.
    if (!status || status.error) return;
    const t = setTimeout(() => setStatus(null), 3000);
    return () => clearTimeout(t);
  }, [status]);

  const setNumbering = useCallback((n: Numbering) => {
    nextNumber.current = n.next;
    setNumberingState(n);
  }, []);

  // ---- Project mutations (all go through history) ----
  const currentSceneId = scene?.id;
  const { set: setProject, replace: replaceProject } = history;
  const updateScene = useCallback(
    (fn: (s: Scene) => Scene, record = true) => {
      const apply = (p: Project) => ({ ...p, scenes: p.scenes.map((s) => (s.id === currentSceneId ? fn(s) : s)) });
      if (record) setProject(apply);
      else replaceProject(apply);
    },
    [setProject, replaceProject, currentSceneId],
  );

  /** Patch several shapes at once (bulk edit / nudge). */
  const updateShapes = useCallback(
    (ids: string[], patch: Partial<Shape> | ((s: Shape) => Partial<Shape>), record = true) =>
      updateScene(
        (s) => ({
          ...s,
          shapes: s.shapes.map((sh) => (ids.includes(sh.id) ? { ...sh, ...(typeof patch === "function" ? patch(sh) : patch) } : sh)),
        }),
        record,
      ),
    [updateScene],
  );

  const addShapes = useCallback(
    (fresh: Shape[]) => {
      updateScene((s) => ({ ...s, shapes: [...s.shapes, ...fresh] }));
      setSelectedIds(fresh.map((s) => s.id));
    },
    [updateScene],
  );

  /** A shape with new points: on an orbit scene, its outline on the frame on screen. */
  const turning = !!scene?.orbit;
  const reshape = useCallback(
    (sh: Shape, points: Point[]): Shape => (turning && !sh.slot ? setOutline(sh, orbitShown, points) : { ...sh, points }),
    [turning, orbitShown],
  );

  const createShape = useCallback(
    (kind: ShapeKind, points: Point[]) => {
      if (!scene) return;
      // Drawn with a placeholder selected: it is that item's outline, keeping its data. The next one follows.
      const waiting = placeholderFor(scene.shapes, selectedIds, kind);
      if (waiting) {
        updateShapes([waiting.id], (sh) => reshape(sh, points));
        const left = placeholdersAfter(scene.shapes, waiting);
        if (left.length) setSelectedIds([left[0].id]);
        return say(left.length ? `${waiting.label} is in place. Next: ${left[0].label} (${left.length} left)` : `${waiting.label} is in place. That was the last one here.`);
      }
      const group = kind === "pin" ? project.categories.find((c) => c.id === pinGroup) : undefined;
      if (group && !turning) {
        const pin = groupPin(scene, group, points[0]);
        addShapes([pin]);
        return say(`Added a ${group.label} pin. Give it its own name in the Inspector.`);
      }
      const id = idSupply(scene, numbering)();
      addShapes([turning ? { id, label: id, kind, points, keys: [{ frame: orbitShown, points }] } : { id, label: id, kind, points }]);
      say(turning ? `Added ${id} on frame ${orbitShown + 1} — turn the building and move it to where it is on other frames` : `Added ${id}`);
    },
    [scene, selectedIds, updateShapes, reshape, numbering, addShapes, say, turning, orbitShown, project.categories, pinGroup],
  );

  /** A route to the selected place, from another; then its line is there to bend. */
  const addRoute = (fromId: string) => {
    const from = scene?.shapes.find((s) => s.id === fromId), to = selectedShapes[0];
    if (!scene || !from || !to) return;
    addShapes([newRoute(scene, from, to)]);
    say("Route added. Fill in its time and distance, and drag the dots on the line to bend it.");
  };

  const deleteSelected = useCallback(() => {
    if (!selectedIds.length) return;
    updateScene((s) => ({ ...s, shapes: s.shapes.filter((sh) => !selectedIds.includes(sh.id)) }));
    say(`Deleted ${selectedIds.length} shape${selectedIds.length > 1 ? "s" : ""}`);
    setSelectedIds([]);
  }, [selectedIds, updateScene, say]);

  /** Copies of the selected shapes, offset a little so they can be seen: one undo step. */
  const duplicateSelected = () => {
    const picked = scene?.shapes.filter((s) => selectedIds.includes(s.id)) ?? [];
    if (!picked.length) return;
    if (picked.some((s) => s.slot)) return say("Units placed on the turning building can't be duplicated", true);
    const makeId = idSupply(scene, numbering);
    const move = (points: Point[]): Point[] => points.map(([x, y]) => [round2(x + 1), round2(y + 1)]);
    addShapes(
      picked.map((s) => {
        const id = makeId();
        return {
          ...structuredClone(s),
          id,
          label: s.label === s.id ? id : s.label,
          points: move(s.points),
          keys: s.keys?.map((k) => ({ ...k, points: k.points && move(k.points) })),
        };
      }),
    );
    say(picked.length === 1 ? "Duplicated 1 shape" : `Duplicated ${picked.length} shapes`);
  };

  /** The selection, else every shape, onto other floors: one undo step. */
  const copyFloors = (targets: FloorTarget[], sourceFloor: number | null, prefix: string) => {
    if (!scene) return;
    const shapes = selectedShapes.length ? selectedShapes : scene.shapes;
    const floors = new Map(targets.map((t) => [t.sceneId, t.floor]));
    history.set((p) => ({ ...p, scenes: p.scenes.map((s) => (floors.has(s.id) ? copyToFloor(shapes, sourceFloor, s, floors.get(s.id)!, prefix).scene : s)) }));
    setCopyingFloors(false);
    say(`Copied to ${targets.length} floor${targets.length === 1 ? "" : "s"} — Save to keep it`);
  };
  const canCopyFloors = !!scene && !scene.orbit && scene.shapes.length > 0 && project.scenes.some((s) => s.id !== scene.id && !s.orbit);

  /** Turning scenes: the selected shapes (one per stretch of frames) as one shape — one undo step. */
  const combineSelected = () => {
    if (!scene) return;
    const result = combineTurning(scene.shapes.filter((s) => selectedIds.includes(s.id)));
    if ("error" in result) return say(result.error, true);
    const { shape, removed } = result;
    updateScene((s) => ({ ...s, shapes: s.shapes.flatMap((sh) => (sh.id === shape.id ? [shape] : removed.includes(sh.id) ? [] : [sh])) }));
    setSelectedIds([shape.id]);
    say(`Combined into ${shape.id}, drawn on ${shape.keys!.filter((k) => k.points).length} frames — removed ${removed.join(", ")}`);
  };

  const renameShape = (oldId: string, newId: string) => {
    if (!newId || newId === oldId) return;
    if (scene.shapes.some((s) => s.id === newId)) return say(`"${newId}" is already used in this scene`, true);
    updateShapes([oldId], { id: newId });
    setSelectedIds([newId]);
  };

  /** The selected shapes' ids "<from>…" → "<to>…" (labels with the id in them too, and their plot details): one undo step. */
  const replacePrefix = (from: string, to: string) => {
    if (!scene || !from || from === to) return;
    const renamed = new Map(scene.shapes.filter((s) => selectedIds.includes(s.id) && s.id.startsWith(from)).map((s) => [s.id, to + s.id.slice(from.length)]));
    if (!renamed.size) return say(`None of the selected ids start with "${from}"`, true);
    const others = new Set(scene.shapes.filter((s) => !renamed.has(s.id)).map((s) => s.id));
    const fresh = [...renamed.values()];
    const clash = fresh.find((id, i) => !id || others.has(id) || fresh.indexOf(id) !== i);
    if (clash !== undefined) return say(clash ? `"${clash}" is already used in this scene` : "An id can't be empty", true);
    setProject((p) => {
      const details = p.details && { ...p.details };
      for (const [old, id] of renamed) {
        if (!details?.[old] || details[id]) continue;
        details[id] = details[old];
        delete details[old];
      }
      return {
        ...p,
        ...(details ? { details } : {}),
        scenes: p.scenes.map((sc) =>
          sc.id !== scene.id
            ? sc
            : { ...sc, shapes: sc.shapes.map((s) => (renamed.has(s.id) ? { ...s, id: renamed.get(s.id)!, label: s.label.split(s.id).join(renamed.get(s.id)!) } : s)) },
        ),
      };
    });
    setSelectedIds((ids) => ids.map((id) => renamed.get(id) ?? id));
    say(`Renamed ${renamed.size} ${renamed.size === 1 ? "shape" : "shapes"}: ${from}… → ${to}… — Save to keep them. Ctrl+Z undoes.`);
  };

  const select = useCallback((ids: string[], mode: "replace" | "toggle" | "add") => {
    setSelectedIds((prev) => {
      if (mode === "replace") return ids;
      if (mode === "add") return [...new Set([...prev, ...ids])];
      return prev.includes(ids[0]) ? prev.filter((id) => id !== ids[0]) : [...prev, ids[0]];
    });
  }, []);

  // ---- Which image tracing reads ----
  const plotting = scene?.trace;
  const source = useMemo(
    () => (plotting && traceFrom === "plotting" ? plottingSource(plotting) : scene ? sceneSource(scene) : null),
    [plotting, traceFrom, scene],
  );

  // ---- Auto-detect ----
  const runDetect = useCallback(
    async (point: Point, options: DetectOptions, limit: Rect | null) => {
      if (!scene || !source) return;
      lastSample.current = point;
      setDetectBusy(true);
      try {
        // Work in the source image's coordinates, then map results back.
        const [sx, sy] = source.fromDisplay(point);
        let sourceLimit: Rect | undefined;
        if (limit) {
          const corners = ([[limit.left, limit.top], [limit.right, limit.top], [limit.right, limit.bottom], [limit.left, limit.bottom]] as Point[]).map(source.fromDisplay);
          const xs = corners.map((c) => c[0]);
          const ys = corners.map((c) => c[1]);
          sourceLimit = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
        }
        if (options.mode === "compare" && (!plotting || traceFrom !== "plotting")) {
          setDetection(null);
          return say("“Compare” needs a reference image, with Detect / wand reading the reference image", true);
        }
        const raw =
          options.mode === "compare" && plotting
            ? await detectByComparison(scene.image, plotting, sx, sy, { ...options, limit: sourceLimit })
            : await detectRegions(source.image, sx, sy, { ...options, limit: sourceLimit });
        if ("error" in raw) {
          setDetection(null);
          return say(raw.error, true);
        }
        const result = { regions: raw.regions.map((region) => region.map((pt) => source.toDisplay(pt)).map(([x, y]): Point => [round2(x), round2(y)])) };
        // Pre-skip areas that are already traced.
        const excluded = new Set<number>();
        result.regions.forEach((region, i) => {
          const c = centroid(region);
          if (scene.shapes.some((s) => s.kind === "polygon" && pointInPolygon(c, s.points))) excluded.add(i);
        });
        setDetection({ regions: result.regions, excluded, overlap: new Set(excluded) });
        const fresh = result.regions.length - excluded.size;
        say(`Found ${fresh} plots — click “Add ${fresh} plots” at the top of the image to keep them`);
      } catch (e) {
        say((e as Error).message, true);
      } finally {
        setDetectBusy(false);
      }
    },
    [scene, source, say, plotting, traceFrom],
  );

  /** Re-run the last detection shortly after a setting changes. */
  const redetect = (options: DetectOptions, limit: Rect | null) => {
    if (detectTimer.current) clearTimeout(detectTimer.current);
    const sample = lastSample.current;
    if (sample && detection) detectTimer.current = setTimeout(() => runDetect(sample, options, limit), 250);
  };

  const clearDetection = () => {
    setDetection(null);
    lastSample.current = null;
  };

  /** Review mode: shift every pending (not yet added) shape, e.g. to fix a small offset from the placement. */
  const nudgeDetection = (dx: number, dy: number) =>
    setDetection((d) => (d ? { ...d, regions: d.regions.map((r) => r.map(([x, y]) => [x + dx, y + dy] as Point)) } : d));

  const addDetected = () => {
    if (!shownDetection) return;
    const kept = shownDetection.regions
      .map((points, i) => ({ points, meta: shownDetection.meta?.[i] }))
      .filter((_, i) => !shownDetection.excluded.has(i));
    // Replace: the earlier results of the same kinds go (see replaceable).
    const keep = (sh: Shape) => !replacing || !replaceable(sh);
    const base = replacing ? { ...scene, shapes: scene.shapes.filter(keep) } : scene;
    const makeId = idSupply(base, numbering);
    // Generated shapes come with their own names (and order); detected ones get ids from the pattern.
    const ordered = shownDetection.meta ? kept : readingOrder(kept, numbering.order);
    const fresh: Shape[] = ordered.map(({ points, meta }) => {
      const id = makeId(meta?.id);
      return {
        id,
        label: meta?.label ?? id,
        kind: meta?.kind ?? "polygon",
        points,
        ...(meta?.color ? { color: meta.color } : {}),
        ...(meta?.style ? { style: meta.style } : {}),
        ...(meta?.category ? { category: meta.category } : {}),
      };
    });
    // Amenity types: their categories (with icons) come in the same undo step as the pins.
    const usedCategories = new Set(fresh.map((f) => f.category));
    const newCategories = generatedCategories.filter((c) => usedCategories.has(c.id) && !project.categories.some((pc) => pc.id === c.id));
    if (newCategories.length) {
      setProject((p) => ({
        ...p,
        categories: [...p.categories, ...newCategories],
        // (with "replace", the old results go in the same step)
        scenes: p.scenes.map((sc) => (sc.id === scene.id ? { ...sc, shapes: [...sc.shapes.filter(keep), ...fresh] } : sc)),
      }));
      setSelectedIds(fresh.map((f) => f.id));
    } else if (replacing) {
      // One undo step: old results out, new ones in.
      updateScene((sc) => ({ ...sc, shapes: [...sc.shapes.filter(keep), ...fresh] }));
      setSelectedIds(fresh.map((f) => f.id));
    } else addShapes(fresh);
    clearDetection();
    say(
      `${replacing ? `Replaced ${replaceWhat} with` : "Added"} ${fresh.length} ${pendingNoun} (${fresh[0].id} … ${fresh[fresh.length - 1].id}) — Save to keep them. Ctrl+Z undoes.`,
    );
  };

  // ---- Facilities from GIS files ----
  /** One undo step: the facilities (outline + icon each) and their new categories; same plot ID = updated in place of the old. */
  const addFacilities = (fresh: Shape[], categories: Category[], summary: string) => {
    if (!scene) return;
    const ids = new Set(fresh.map((s) => s.id));
    const count = (shapes: Shape[]) => shapes.filter((s) => s.kind === "polygon").length;
    const updated = count(scene.shapes.filter((s) => ids.has(s.id)));
    setProject((p) => ({
      ...p,
      categories: [...p.categories, ...categories.filter((c) => !p.categories.some((pc) => pc.id === c.id))],
      scenes: p.scenes.map((sc) => (sc.id === scene.id ? { ...sc, shapes: [...sc.shapes.filter((s) => !ids.has(s.id)), ...fresh] } : sc)),
    }));
    setSelectedIds(fresh.map((s) => s.id));
    setFacilitiesOpen(false);
    const added = count(fresh) - updated;
    say(`${summary}: ${added} added${updated ? `, ${updated} updated` : ""} — Save to keep them. Ctrl+Z undoes.`);
  };

  // ---- Generate from reference ----
  const runGenerate = async () => {
    if (!scene?.trace || !generateModes.length) return;
    setDetection(null);
    // Each kind in turn; together they become one preview and one "Add".
    const shapes: Shape[] = [];
    const categories: Category[] = [];
    const found: string[] = [];
    const failed: string[] = [];
    // The generators fine-tune the reference's placement before tracing; the
    // next kind starts from it, and it is kept on the scene afterwards.
    let current = scene;
    let refined: Affine | null = null;
    try {
      for (const mode of generateModes) {
        setGenerating(mode);
        const part = await generateFromReference(mode, current, plotPrefix);
        if ("error" in part) {
          failed.push(`${GENERATE_NOUN[mode]}: ${part.error}`);
          continue;
        }
        if (part.transform && current.trace) {
          refined = part.transform;
          current = { ...current, trace: { ...current.trace, transform: part.transform } };
        }
        const taken = new Set(shapes.map((s) => s.id));
        shapes.push(...part.shapes.map((s) => (taken.has(s.id) ? { ...s, id: `${mode}-${s.id}` } : s)));
        categories.push(...(part.categories ?? []).filter((c) => !categories.some((k) => k.id === c.id)));
        const named = mode === "areas" ? ` (${part.shapes.filter((s) => !/^(Area|area) \d+$/.test(s.label)).length} named)` : "";
        found.push(`${part.shapes.length} ${GENERATE_NOUN[mode]}${named}`);
      }
      // Matching points (3+) define the placement themselves: leave those alone.
      if (refined && (plotting?.points?.length ?? 0) < 3) {
        const transform = refined;
        updateTrace((t) => ({ ...t, transform }));
      }
      const result = { shapes, categories };
      setGeneratedCategories(result.categories);
      setGeneratedNoun(generateModes.length === 1 ? GENERATE_NOUN[generateModes[0]] : "shapes");
      const iconOfCategory = new Map(result.categories.map((c) => [c.id, c.icon]));
      if (!result.shapes.length) {
        return say(failed.length ? failed.join(" · ") : "Nothing found on the reference — is it placed on your image (Place reference…)?", true);
      }
      const regions = result.shapes.map((s) => s.points);
      // Pre-skip what is already there, as Auto-detect does: areas already
      // traced, and pins already at the same spot (a second run of amenities).
      // Lines are never skipped.
      const excluded = new Set<number>();
      const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], ((p[1] - q[1]) * scene.height) / scene.width) < 0.6;
      result.shapes.forEach((shape, i) => {
        if (shape.kind === "pin") {
          if (scene.shapes.some((s) => s.kind === "pin" && near(s.points[0], shape.points[0]))) excluded.add(i);
          return;
        }
        if (shape.kind !== "polygon") return;
        const c = centroid(shape.points);
        if (scene.shapes.some((s) => s.kind === "polygon" && pointInPolygon(c, s.points))) excluded.add(i);
      });
      setDetection({
        regions,
        excluded,
        overlap: new Set(excluded),
        meta: result.shapes.map((s) => ({ id: s.id, label: s.label, color: s.color, kind: s.kind, style: s.style, category: s.category, icon: s.category ? iconOfCategory.get(s.category) : undefined })),
      });
      setGenerateOpen(false);
      say(
        `Found ${found.join(", ")} — click “Add” at the top of the image to keep them${refined ? " · the reference's placement was fine-tuned" : ""}${failed.length ? ` · not done: ${failed.join(" · ")}` : ""}`,
        failed.length > 0,
      );
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setGenerating(null);
    }
  };

  // ---- Numbering ----
  const numberShape = (target: Shape) => {
    const index = nextNumber.current;
    const id = idAt(numbering, index);
    if (!id) return say("The pasted list has run out of ids", true);
    nextNumber.current = index + 1;
    setNumberingState((n) => ({ ...n, next: index + 1 }));
    // Find the shape by its points array, not its id: during a fast sweep the
    // id may already have changed (a swap) in an update not yet rendered.
    updateScene((s) => {
      const current =
        s.shapes.find((sh) => sh.points === target.points || sh.keys?.some((k) => k.points === target.points)) ??
        s.shapes.find((sh) => sh.id === target.id); // a turning scene's in-between outline
      return current ? { ...s, shapes: renameWithSwap(s.shapes, current.id, id, numbering.setLabel) } : s;
    });
    setSelectedIds([]);
  };

  const autoNumber = (scope: "selected" | "all") => {
    const targets = scene.shapes.filter((s) => (scope === "selected" ? selectedIds.includes(s.id) : s.kind !== "line"));
    const ordered = readingOrder(targets, numbering.order);
    const ids = ordered.map((_, i) => idAt(numbering, i));
    if (ids.some((id) => !id)) return say(`The list has ${parseIdList(numbering.list).length} ids for ${ordered.length} shapes`, true);
    if (new Set(ids).size !== ids.length) return say("The ids would repeat — check the pattern / list", true);
    const targetIds = new Set(targets.map((t) => t.id));
    const clash = scene.shapes.find((s) => !targetIds.has(s.id) && ids.includes(s.id));
    if (clash) return say(`"${clash.id}" is already used by a shape outside this selection`, true);
    const rename = new Map(ordered.map((s, i) => [s.id, ids[i]!]));
    updateScene((s) => ({
      ...s,
      shapes: s.shapes.map((sh) => {
        const id = rename.get(sh.id);
        return id ? { ...sh, id, label: numbering.setLabel || sh.label === sh.id ? id : sh.label } : sh;
      }),
    }));
    setSelectedIds((sel) => sel.map((x) => rename.get(x) ?? x));
    setNumbering({ ...numbering, next: ordered.length });
    say(`Numbered ${ordered.length} shapes: ${ids[0]} … ${ids[ids.length - 1]}`);
  };

  // ---- JSON: save / download / copy / import ----
  // "View on POC": from then on, each save goes to its page there too.
  const [onPoc, setOnPoc] = useState(false);
  const [pocUrl, setPocUrl] = useState<string>();
  const [sending, setSending] = useState(false);
  useEffect(() => {
    publishSetup().then((s) => setPocUrl(s.pocUrl), () => {});
    if (editorStorage() === "browser") isPublished().then(setOnPoc, () => {});
  }, []);
  const sendToPoc = useCallback(
    async (done: string) => {
      setSending(true);
      try {
        const url = await publish(project, say);
        setOnPoc(true);
        say(done);
        return url;
      } catch (e) {
        say(`Saved in this browser, but not on the POC: ${(e as Error).message}`, true);
        throw e;
      } finally {
        setSending(false);
      }
    },
    [project, say],
  );
  /** The saved file's version (files mode): a save is refused if it changed since. */
  const savedVersion = useRef(initialVersion);
  /** Writes data/project.json. Resolves true when saved. */
  const save = useCallback(async () => {
    setSaving(true);
    try {
      if (editorStorage() === "browser") {
        await saveProject(project);
        setSavedJson(json);
        markSaved();
        if (onPoc) void sendToPoc("Saved, and updated on the POC").catch(() => {});
        else say("Saved in this browser — Download backup (File menu) to keep a copy");
        return true;
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (savedVersion.current) headers["If-Match"] = `"${savedVersion.current}"`;
      const res = await fetch("/api/project", { method: "PUT", headers, body: json });
      const answer = (await res.json().catch(() => ({}))) as { version?: string; error?: string };
      if (res.ok) {
        savedVersion.current = answer.version;
        setSavedJson(json);
        markSaved();
        say("Saved");
        return true;
      }
      if (res.status === 412) {
        say("Not saved: the project was changed elsewhere since this tab opened it (another tab, a script or a project switch). Download your version (File menu) if you need it, then reload.", true);
        return false;
      }
      say(`Save failed: ${answer.error ?? `server answered ${res.status}`}`, true);
      return false;
    } catch (e) {
      // Offline, dev server stopped, browser storage full or blocked…
      say(`Save failed: ${(e as Error).message || "couldn't reach the server"}. Your changes are still here — try again.`, true);
      return false;
    } finally {
      setSaving(false);
    }
  }, [json, project, say, markSaved, onPoc, sendToPoc]);

  /** What "replace" would remove: the scene's earlier results of the same kinds —
   *  its areas (when adding areas / plots), its pins in the amenity types being
   *  added or with the same ids, its lines with the same ids. Hand-placed pins
   *  and other lines stay. */
  const replaceable = (sh: Shape) => {
    if (!detection) return false;
    const meta = detection.meta;
    if (sh.kind === "polygon") return !meta || meta.some((m) => (m.kind ?? "polygon") === "polygon");
    // pins: in an amenity type being added, or with a new pin's id (an earlier run whose category was cleared)
    if (sh.kind === "pin") return !!meta?.some((m) => m.kind === "pin" && ((!!sh.category && m.category === sh.category) || m.id === sh.id));
    return !!meta?.some((m) => m.kind === "line" && m.id === sh.id);
  };
  const toReplace = scene?.shapes.filter(replaceable) ?? [];
  const replacing = replaceExisting && toReplace.length > 0;
  const replaceWhat = (["polygon", "pin", "line"] as const)
    .map((kind) => [toReplace.filter((s) => s.kind === kind).length, { polygon: "areas", pin: "pins", line: "lines" }[kind]] as const)
    .filter(([n]) => n)
    .map(([n, word]) => `${n} ${word}`)
    .join(" and ");
  // Replacing: results where something already is aren't skipped (it goes).
  const shownDetection: Detection | null =
    detection && replacing ? { ...detection, excluded: new Set([...detection.excluded].filter((i) => !detection.overlap?.has(i))) } : detection;
  const pendingCount = shownDetection ? shownDetection.regions.length - shownDetection.excluded.size : 0;
  const pendingNoun = shownDetection?.meta ? generatedNoun : "plots";
  const pendingWarning = () => {
    if (!pendingCount) return false;
    say(`${pendingCount} detected plots aren't added yet — click “Add ${pendingCount} plots” at the top of the image first`, true);
    return true;
  };

  /** The viewer reads the saved file — so save first, then open it. */
  const preview = async () => {
    // Orange auto-detect results aren't shapes yet — previewing would show none of them.
    if (pendingWarning()) return;
    // Open the tab now (inside the click) so popup blockers allow it.
    const tab = window.open("about:blank", "_blank");
    if (dirty && !(await save())) return tab?.close();
    if (editorStorage() === "browser") {
      if (tab) tab.location.href = `/preview?scene=${encodeURIComponent(scene.id)}`;
      return;
    }
    if (!scene.shapes.length) say("This scene has no shapes yet — detect or draw some, then Save", true);
    if (tab) tab.location.href = sceneHref(scene.id);
  };

  const viewOnPoc = async () => {
    if (pendingWarning()) return;
    const tab = window.open("about:blank", "_blank"); // now, inside the click, so popup blockers allow it
    if (tab) tab.document.body.textContent = "Opening your project on the POC…";
    try {
      if (editorStorage() === "browser") {
        await saveProject(project);
        setSavedJson(json);
        markSaved();
        const url = await sendToPoc("On the POC. Every save updates it there");
        if (tab) tab.location.href = url;
        else say("It's on the POC, but your browser blocked the new tab. Allow pop-ups for this site, then press “View on POC” again.", true);
      } else if (dirty && !(await save())) tab?.close();
      else if (tab) tab.location.href = `${pocUrl}/preview/current`;
    } catch {
      tab?.close();
    }
  };

  const copy = async (data: unknown, what: string) => {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    say(`Copied ${what} to the clipboard`);
  };

  // ---- Exports: every area as an SVG path (in the image's pixels) ----
  const copyPaths = () => {
    if (pendingWarning() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    copy(scenePaths(scene), `${scene.shapes.length} SVG paths`);
  };
  const downloadSvg = () => {
    if (pendingWarning() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    const url = URL.createObjectURL(new Blob([sceneSvg(scene)], { type: "image/svg+xml" }));
    Object.assign(document.createElement("a"), { href: url, download: `${scene.id}-areas.svg` }).click();
    URL.revokeObjectURL(url);
  };
  const downloadPathsJson = () => {
    if (pendingWarning() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    download(`${scene.id}-paths.json`, scenePaths(scene));
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Project & { images?: Record<string, string> };
      if (!Array.isArray(parsed.scenes)) throw new Error("no scenes");
      // A backup from the hosted editor carries its images inline.
      const data = parsed.images ? await restoreImages(parsed) : parsed;
      history.set({ ...data, categories: data.categories ?? [] });
      setSceneId(data.startScene || data.scenes[0]?.id);
      say("Imported — Save to keep it");
    } catch {
      say("That file isn't a project.json", true);
    }
  };

  // ---- Align SVG ----
  const loadSvg = async (file: File) => {
    const svg = parseSvg(await file.text());
    if (!svg) return say("No usable shapes in that SVG", true);
    // Start centred, at 80% of the image, keeping the SVG's aspect ratio.
    const svgAspect = svg.viewW / svg.viewH;
    const imageAspect = scene.width / scene.height;
    const width = svgAspect > imageAspect ? 80 : (80 * svgAspect) / imageAspect;
    const height = (width * imageAspect) / svgAspect;
    setAlign({ svg, box: { left: (100 - width) / 2, top: (100 - height) / 2, width, height } });
    setTool("select");
    say(`${svg.shapes.length} shapes loaded — drag/resize the yellow box onto the image, then Apply`);
  };

  const applyAlign = () => {
    if (!align) return;
    const makeId = idSupply(scene, numbering);
    addShapes(
      align.svg.shapes.map((s) => {
        const id = makeId(s.id);
        return { id, label: id, kind: s.kind, points: s.points.map((p) => applyBox(align.svg, align.box, p)) };
      }),
    );
    setAlign(null);
    say(`Added ${align.svg.shapes.length} shapes`);
  };

  // ---- The reference image: placement + matching points ----
  const updateTrace = (fn: (t: TraceImage) => TraceImage, record = true) =>
    updateScene((s) => {
      if (!s.trace) return s;
      const next = fn(s.trace);
      // Any change of the placement counts as "placed" (a perfect fit equals the default).
      const moved = next.transform !== s.trace.transform || next.points !== s.trace.points;
      return { ...s, trace: moved && next.placed !== false ? { ...next, placed: true } : next };
    }, record);

  /** With 3+ matching points the overall placement follows a straight fit of
   *  them (that's the whole fit for "affine"; the base for the others). */
  const withFit = (t: TraceImage): TraceImage => {
    const pts = t.points ?? [];
    const m = pts.length >= 3 ? fitAffine(pts) : null;
    return m ? { ...t, transform: m } : t;
  };

  const FIT_NAMES: Record<WarpKind, string> = { affine: "Straight", perspective: "Perspective", mesh: "Flexible" };
  const describeFit = (t: TraceImage) => {
    const pts = t.points ?? [];
    const kind = t.warp ?? "affine";
    if (pts.length < MIN_POINTS[kind]) return `${pts.length} of ${MIN_POINTS[kind]} matching points for the ${FIT_NAMES[kind]} fit`;
    return `${FIT_NAMES[kind]} fit from ${pts.length} points — average error ${mapperError(traceMapper(t), pts).toFixed(2)}%`;
  };

  const onAlignClick = (p: Point) => {
    if (!plotting || plotting.locked) return;
    if (sideBySide && aligning?.awaiting !== "to") {
      say("① Click the spot on the REFERENCE (left) first, then the same spot here", !!aligning?.awaiting);
      return;
    }
    if (!aligning?.awaiting) return;
    if (aligning.awaiting === "from") {
      // The click is on the scene; store where that is on the reference image.
      setAligning({ awaiting: "to", pending: traceMapper(plotting).toReference(p) });
      setImageView("development");
      say("② Now click the SAME spot on your image");
      return;
    }
    const next = withFit({ ...plotting, points: [...(plotting.points ?? []), { from: aligning.pending!, to: p }] });
    updateTrace(() => next);
    setAligning({ awaiting: null });
    showCompare();
    say(describeFit(next));
  };

  /** Side by side: a click on the reference pane starts a matching point. */
  const onPickReference = (p: Point) => {
    setAligning({ awaiting: "to", pending: p });
    say("② Now click the SAME spot on your image (right)");
  };

  /** Placement fields: the reference and its matching points move together. */
  const setPlacement = (field: keyof Placement, value: number) => {
    if (!plotting || !Number.isFinite(value)) return;
    const sizes = { refW: plotting.width, refH: plotting.height, sceneW: scene.width, sceneH: scene.height };
    const next = fromPlacement({ ...toPlacement(plotting.transform, sizes), [field]: value }, sizes);
    const d = composeAffine(next, invertAffine(plotting.transform));
    updateTrace((t) => ({ ...t, transform: next, points: t.points?.map((q) => ({ ...q, to: applyAffine(d, q.to) })) }));
  };

  const runStep = (to: StepTarget) => {
    if (to === "project") setLeftOpen(true);
    else if (to === "preview") {
      checklist.markPreviewed();
      void preview();
    } else if (to === "save") void save();
    else setTool(to);
  };

  // ---- Keyboard shortcuts ----
  const keyState = useRef({ save, selectedIds, scene, updateScene, reshape, frame: orbitShown, deleteSelected, duplicateSelected, history, openSearch: () => {} });
  useEffect(() => {
    keyState.current = { save, selectedIds, scene, updateScene, reshape, frame: orbitShown, deleteSelected, duplicateSelected, history, openSearch: keyState.current.openSearch };
  });
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  // Small windows: keep the canvas usable by starting with the side panels closed
  // (the toggles in the top bar, or [ and ], bring them back).
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1099px)");
    const tiny = window.matchMedia("(max-width: 799px)");
    const fit = () => {
      setRightOpen(!narrow.matches);
      setLeftOpen(!tiny.matches);
    };
    fit();
    narrow.addEventListener("change", fit);
    tiny.addEventListener("change", fit);
    return () => {
      narrow.removeEventListener("change", fit);
      tiny.removeEventListener("change", fit);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Search opens from anywhere, a text field included — but not over another dialog.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector('[role="dialog"]')) keyState.current.openSearch();
        return;
      }
      if (e.defaultPrevented || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      const s = keyState.current;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") s.save();
      else if (mod && key === "z" && !e.shiftKey) s.history.undo();
      else if (mod && (key === "y" || (key === "z" && e.shiftKey))) s.history.redo();
      else if (mod && key === "a") setSelectedIds(s.scene?.shapes.map((sh) => sh.id) ?? []);
      else if (mod && key === "d" && s.selectedIds.length) s.duplicateSelected();
      else if (mod) return;
      else if (key === "?") setShortcutsOpen(true);
      else if (key === "[") setLeftOpen((o) => !o);
      else if (key === "]") setRightOpen((o) => !o);
      else if ((key === "delete" || key === "backspace") && s.selectedIds.length) s.deleteSelected();
      else if (key === "escape") {
        setSelectedIds([]);
        setDetection(null);
      } else if (key.startsWith("arrow") && s.selectedIds.length) {
        const step = e.shiftKey ? 1 : 0.1;
        const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        s.updateScene((sc) => ({
          ...sc,
          shapes: sc.shapes.map((sh) => {
            if (!s.selectedIds.includes(sh.id)) return sh;
            // On a turning scene, the outline on screen (hidden there = left alone).
            const shown = sc.orbit && sh.keys?.length ? outlineAt(sh.keys, s.frame) : sh.points;
            return shown ? s.reshape(sh, shown.map(([x, y]) => [Math.round((x + dx) * 100) / 100, Math.round((y + dy) * 100) / 100])) : sh;
          }),
        }));
      } else {
        const t = TOOLS.find((t) => t.key.toLowerCase() === key);
        if (!t) return;
        setTool(t.id);
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Warn before leaving with unsaved changes (not when switching projects: that saves first).
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const colorOf = useCallback((s: Shape) => (isRoute(s) && !s.color ? routeSettings(project.routes).color : shapeColor(project, s)), [project]);
  const iconOf = useCallback((s: Shape) => s.icon ?? project.categories.find((c) => c.id === s.category)?.icon, [project]);
  const selectedShapes = scene?.shapes.filter((s) => selectedIds.includes(s.id)) ?? [];

  const openScene = (id: string) => {
    setSceneId(id);
    setSelectedIds([]);
    setAlign(null);
    clearDetection();
    setDetectLimit(null);
  };

  /** A scene, and a shape on it selected and brought into view (checks and Progress point here). */
  const showAt = (id: string, shape?: string) => {
    if (id !== scene?.id) openScene(id);
    setSelectedIds(shape ? [shape] : []);
    if (shape) setFocusRequest((r) => ({ id: shape, n: (r?.n ?? 0) + 1 }));
  };

  /** What ⌘K finds: actions, tools, this scene's shapes, every scene. */
  const commands = (): Command[] => [
    { id: "new-project", group: "Actions", label: "New project", icon: FilePlus2, run: () => void newProjectFlow() },
    { id: "projects", group: "Actions", label: "Open another project", icon: FolderOpen, run: () => setProjectsOpen(true) },
    { id: "guide", group: "Actions", label: "How it works", icon: Compass, run: () => setGuideOpen(true) },
    { id: "steps", group: "Actions", label: "Show the “What next?” list", icon: ListChecks, run: () => checklist.setShown(true) },
    { id: "save", group: "Actions", label: "Save", keys: `${mod} S`, icon: Save, run: () => void save() },
    { id: "preview", group: "Actions", label: "Preview in the viewer", icon: ExternalLink, run: () => void preview() },
    { id: "undo", group: "Actions", label: "Undo", keys: `${mod} Z`, icon: Undo2, run: history.undo },
    { id: "redo", group: "Actions", label: "Redo", keys: `${mod} ⇧ Z`, icon: Redo2, run: history.redo },
    ...(selectedIds.length ? [{ id: "duplicate", group: "Actions", label: "Duplicate selected shapes", keys: `${mod} D`, icon: Copy, run: duplicateSelected }] : []),
    ...(canCopyFloors ? [{ id: "copy-floors", group: "Actions", label: "Copy to other floors", icon: Layers, run: () => setCopyingFloors(true) }] : []),
    { id: "progress", group: "Actions", label: "Progress: what is left to do", icon: ListChecks, run: () => setProgressOpen(true) },
    { id: "labels", group: "Actions", label: showLabels ? "Hide labels" : "Show labels", icon: Tag, run: () => setShowLabels((on) => !on) },
    { id: "left", group: "Actions", label: leftOpen ? "Hide project panel" : "Show project panel", keys: "[", icon: PanelLeft, run: () => setLeftOpen((o) => !o) },
    { id: "right", group: "Actions", label: rightOpen ? "Hide shapes panel" : "Show shapes panel", keys: "]", icon: PanelRight, run: () => setRightOpen((o) => !o) },
    { id: "json", group: "Actions", label: "Edit JSON", icon: Maximize2, run: () => setJsonScope(selectedIds.length ? "selection" : "scene") },
    { id: "keys", group: "Actions", label: "Keyboard shortcuts", keys: "?", icon: Keyboard, run: () => setShortcutsOpen(true) },
    ...TOOLS.map((t) => ({ id: `tool-${t.id}`, group: "Tools", label: t.label, detail: t.title, keys: t.key, icon: TOOL_ICONS[t.id], run: () => setTool(t.id) })),
    ...project.scenes.map((s) => ({ id: `scene-${s.id}`, group: "Scenes", label: s.title, detail: s.id, icon: ImageIcon, run: () => openScene(s.id) })),
    ...(scene?.shapes ?? []).map((s) => ({
      id: `shape-${s.id}`,
      group: `Shapes in ${sceneName(project.scenes, scene)}`,
      label: s.id,
      detail: s.label === s.id ? undefined : s.label,
      icon: Pentagon,
      run: () => {
        setSelectedIds([s.id]);
        setRightOpen(true);
        setFocusRequest((r) => ({ id: s.id, n: (r?.n ?? 0) + 1 }));
      },
    })),
  ];

  /** The New project page; in the browser-saved editor, where there are no templates, the dialog. */
  const newProjectFlow = async () => {
    if (editorStorage() === "browser") return setProjectsOpen(true);
    if (dirty && !(await save())) return;
    leaving.current = true;
    router.push("/editor/new");
  };

  const openSearch = () => setSearch(commands());
  // The key listener is set up once; hand it the current opener.
  useEffect(() => {
    keyState.current.openSearch = openSearch;
  });

  /** The floating panel for the current tool / placement. */
  const toolPanel = !scene ? null : tool === "pin" && !aligning && !generateOpen ? (
      <PinPanel project={project} group={pinGroup} onGroup={setPinGroup} onClose={() => setTool("select")} />
    ) : generateOpen && plotting && !aligning ? (
      <GeneratePanel
        modes={generateModes}
        onModes={setGenerateModes}
        prefix={plotPrefix}
        onPrefix={setPlotPrefix}
        busy={generating}
        unplaced={!plotting.placed && plotting.transform.every((v, i) => v === IDENTITY[i]) && !(plotting.points ?? []).length}
        onGenerate={runGenerate}
        onPlace={() => {
          setGenerateOpen(false);
          setAligning({ awaiting: null });
          showCompare();
          setTool("select");
        }}
        onClose={() => setGenerateOpen(false)}
      />
    ) : aligning && plotting ? (
      <ReferencePanel
        trace={plotting}
        sizes={{ refW: plotting.width, refH: plotting.height, sceneW: scene.width, sceneH: scene.height }}
        awaiting={aligning.awaiting}
        fitText={describeFit(plotting)}
        onPlacement={setPlacement}
        onWarp={(warp) => {
          const next = { ...plotting, warp };
          updateTrace(() => next);
          say(describeFit(next));
        }}
        onLock={() => updateTrace((t) => ({ ...t, locked: !t.locked }))}
        onAddPoint={() => {
          setAligning({ awaiting: "from" });
          if (!sideBySide) setImageView("plotting");
          say(`① Click a sharp, recognisable spot on the REFERENCE${sideBySide ? " (left)" : ""} (a plot corner, road junction…)`);
        }}
        onCancelPoint={() => {
          setAligning({ awaiting: null });
          showCompare();
        }}
        onRemovePoint={(i) => updateTrace((t) => withFit({ ...t, points: (t.points ?? []).filter((_, j) => j !== i) }))}
        onClearPoints={() => updateTrace((t) => ({ ...t, points: [] }))}
        onReset={() => updateTrace((t) => ({ ...t, transform: IDENTITY, points: [], warp: "affine", placed: false }))}
        autoAligning={autoAligning}
        onAutoAlign={async () => {
          setAutoAligning("Starting…");
          try {
            const result = await autoAlign(scene.image, plotting.image, setAutoAligning);
            if ("error" in result) say(result.error, true);
            else {
              updateTrace((t) => ({ ...t, transform: result.transform, points: [], warp: "affine" }));
              showCompare();
              const warning = placementWarning(result.transform, result.score, result.method);
              say(
                warning ??
                  `Placed automatically by ${result.method === "edges" ? "matching edges" : "matching the pictures"} (similarity ${(result.score * 100).toFixed(0)}%) — check the Overlay view, add matching points to refine`,
                !!warning,
              );
            }
          } catch (e) {
            say((e as Error).message, true);
          } finally {
            setAutoAligning(null);
          }
        }}
        onDone={() => {
          updateTrace((t) => (t.placed ? t : { ...t, placed: true }), false);
          setAligning(null);
          showCompare();
        }}
      />
    ) : tool === "wand" ? (
      <WandPanel options={traceOptions} onChange={setTraceOptions} />
    ) : tool === "detect" ? (
      <DetectPanel
        options={traceOptions}
        hasPlotting={!!plotting}
        onChange={(o) => {
          setTraceOptions(o);
          redetect(o, detectLimit);
        }}
        numbering={numbering}
        onNumbering={setNumbering}
        detection={shownDetection}
        limit={detectLimit}
        busy={detectBusy}
        onClearLimit={() => {
          setDetectLimit(null);
          redetect(traceOptions, null);
        }}
        onAdd={addDetected}
        onClear={clearDetection}
      />
    ) : tool === "number" ? (
      <NumberPanel
        numbering={numbering}
        onChange={setNumbering}
        selectedCount={selectedIds.length}
        shapeCount={scene.shapes.filter((s) => s.kind !== "line").length}
        onAutoNumber={autoNumber}
      />
    ) : null;

  return (
    <div className="apple-ui fixed inset-0 flex flex-col bg-parchment text-ink">
        <a href="#editor-canvas" onClick={(e) => { e.preventDefault(); document.getElementById("editor-canvas")?.focus(); }} className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-action focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-white">
          Skip to map canvas
        </a>
        <TopBar
          projectTitle={project.title}
          sceneTitle={scene?.title}
          hasScene={!!scene}
          dirty={dirty}
          saving={saving}
          storage={editorStorage()}
          leftOpen={leftOpen}
          onToggleLeft={() => setLeftOpen((o) => !o)}
          rightOpen={rightOpen}
          onToggleRight={() => setRightOpen((o) => !o)}
          showLabels={showLabels}
          onShowLabels={setShowLabels}
          onProgress={() => setProgressOpen(true)}
          onAlignSvg={loadSvg}
          onFacilities={() => setFacilitiesOpen(true)}
          onAreaSheet={() => setAreaSheetOpen(true)}
          onUnitSheet={project.contract ? () => setUnitSheetOpen(true) : undefined}
          onLandmarkSheet={() => setLandmarkSheetOpen(true)}
          onConnectApi={project.contract ? () => setConnectApiOpen(true) : undefined}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onUndo={history.undo}
          onRedo={history.redo}
          onPreview={preview}
          poc={project.scenes.length && (pocUrl || editorStorage() === "browser") ? { live: onPoc, busy: sending, onOpen: () => void viewOnPoc() } : undefined}
          onSave={save}
          onSearch={openSearch}
          onProjects={() => setProjectsOpen(true)}
          onNewProject={newProjectFlow}
          onGuide={() => setGuideOpen(true)}
          onNextSteps={() => checklist.setShown(true)}
          onShortcuts={() => setShortcutsOpen(true)}
          jsonMenu={{
            sceneTitle: scene?.title,
            selectedCount: selectedIds.length,
            onSave: save,
            onDownloadProject: async () => {
              if (editorStorage() !== "browser") return download("project.json", project);
              const url = URL.createObjectURL(new Blob([await backupJson(project)], { type: "application/json" }));
              Object.assign(document.createElement("a"), { href: url, download: `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "project"}.json` }).click();
              URL.revokeObjectURL(url);
            },
            onDownloadScene: () => download(`${scene.id}.json`, scene),
            onCopyScene: () => {
              if (pendingWarning()) return;
              copy(scene, `scene "${scene.title}" (${scene.shapes.length} shapes)`);
            },
            shapeCount: scene?.shapes.length ?? 0,
            onCopyPaths: copyPaths,
            onDownloadSvg: downloadSvg,
            onDownloadPaths: downloadPathsJson,
            onCopySelected: () => copy(selectedShapes, `${selectedShapes.length} shapes`),
            onImport: importJson,
            onEditJson: () => setJsonScope(selectedIds.length ? "selection" : "scene"),
          }}
        />

      <div className="flex min-h-0 flex-1">
      <div className="shrink-0 overflow-hidden transition-[width] duration-300 ease-out-soft" style={{ width: leftOpen ? 272 : 0 }} inert={!leftOpen}>
      <div className="flex h-full w-[272px]">
      <ProjectPanel
        project={project}
        sceneId={scene?.id}
        onSelectScene={openScene}
        onChange={history.set}
        onPlaceGroup={(id) => {
          setPinGroup(id);
          setTool("pin");
          say("Click the image where it goes. Click again for more.");
        }}
        onStatus={say}
        onProjects={() => setProjectsOpen(true)}
        onShow={showAt}
      />
      </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {scene && plotting && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-hairline bg-surface px-3 py-1 text-xs">
            {plotting ? (
              <>
                <span className="text-xs font-semibold text-ink">Images</span>
                <div className={SEGMENTED}>
                  {(
                    [
                      ["side", "Side by side"],
                      ["development", "Your image"],
                      ["plotting", "Reference"],
                      ["overlay", "Overlay"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setImageView(v)}
                      className={imageView === v ? SEGMENT_ON : SEGMENT}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {imageView === "overlay" && (
                  <label className="flex items-center gap-1.5 whitespace-nowrap">
                    Reference opacity
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={plotting.opacity ?? 0.5}
                      onChange={(e) => updateTrace((t) => ({ ...t, opacity: Number(e.target.value) }), false)}
                      className="w-24"
                    />
                  </label>
                )}
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  Detect / wand read
                  <Select
                    className="w-auto!"
                    value={traceFrom}
                    onChange={(v) => setTraceFrom(v as "plotting" | "development")}
                    options={[
                      { value: "plotting", label: "the reference image" },
                      { value: "development", label: "your image" },
                    ]}
                  />
                </label>
                <button
                  type="button"
                  className={`${BUTTON}`}
                  onClick={() => {
                    setAligning({ awaiting: null });
                    showCompare();
                    setTool("select");
                    setDetection(null);
                  }}
                >
                  Place reference…
                </button>
                <button
                  type="button"
                  className={`${PRIMARY_BUTTON}`}
                  title="Trace every area / plot on the reference in one go"
                  onClick={() => {
                    setAligning(null);
                    setGenerateOpen(true);
                  }}
                >
                  {generating ? "Generating…" : "Generate from reference…"}
                </button>
              </>
            ) : null}
          </div>
        )}
        {areaSheetOpen && (
          <Modal onClose={() => setAreaSheetOpen(false)}>
            <AreaSheetDialog
              project={project}
              onClose={() => setAreaSheetOpen(false)}
              onApply={(next, renamed) => {
                history.set(() => next);
                if (renamed[sceneId]) setSceneId(renamed[sceneId]);
                setAreaSheetOpen(false);
                say("Area details filled in from the spreadsheet — Save to keep them. Ctrl+Z undoes.");
              }}
            />
          </Modal>
        )}
        {unitSheetOpen && (
          <Modal onClose={() => setUnitSheetOpen(false)}>
            <UnitSheetDialog
              project={project}
              onClose={() => setUnitSheetOpen(false)}
              onApply={(next, message) => {
                history.set(() => next);
                setUnitSheetOpen(false);
                say(`${message} — Save to keep it. Ctrl+Z undoes.`);
              }}
            />
          </Modal>
        )}
        {landmarkSheetOpen && scene && (
          <Modal onClose={() => setLandmarkSheetOpen(false)}>
            <LandmarkSheetDialog
              project={project}
              scene={scene}
              onClose={() => setLandmarkSheetOpen(false)}
              onApply={(next, message) => {
                history.set(() => next);
                setLandmarkSheetOpen(false);
                say(`${message} — Save to keep it. Ctrl+Z undoes.`);
              }}
            />
          </Modal>
        )}
        {connectApiOpen && (
          <Modal onClose={() => setConnectApiOpen(false)}>
            <ConnectApiDialog
              project={project}
              onClose={() => setConnectApiOpen(false)}
              onApply={(next, message) => {
                history.set(() => next);
                setConnectApiOpen(false);
                say(`${message} — Save to keep it. Ctrl+Z undoes.`);
              }}
            />
          </Modal>
        )}
        {facilitiesOpen && scene && (
          <Modal onClose={() => setFacilitiesOpen(false)}>
            <SceneFacilities scene={scene} onClose={() => setFacilitiesOpen(false)} onAdd={addFacilities} />
          </Modal>
        )}

        {align && (
          <div className="flex items-center gap-2 border-b border-hairline bg-surface px-4 py-2 text-xs">
            Aligning {align.svg.shapes.length} SVG shapes — drag the box, drag corners to resize (Alt = from centre).
            <span className="font-mono text-xs text-ink-48">
              {align.box.left.toFixed(2)}, {align.box.top.toFixed(2)}, {align.box.width.toFixed(2)} × {align.box.height.toFixed(2)}
            </span>
            <button type="button" className={`${PRIMARY_BUTTON} ml-auto`} onClick={applyAlign}>Apply</button>
            <button type="button" className={BUTTON} onClick={() => setAlign(null)}>Cancel</button>
          </div>
        )}

        {scene ? (
          <div className="relative flex min-h-0 flex-1">
            <FloatingTools tool={tool} onTool={setTool} />
            {checklist.shown && !align && tool !== "pin" && (
              <NextSteps
                steps={checklist.steps}
                onStep={runStep}
                onHide={() => checklist.setShown(false)}
              />
            )}
            {/* Side by side: the panel gets its own column, so it covers neither image. */}
            {plotting && sideBySide && toolPanel && <div className="relative w-[21.5rem] shrink-0 bg-parchment">{toolPanel}</div>}
            {plotting && sideBySide && (
              <ReferencePane
                trace={plotting}
                aligning={aligning}
                cursor={linkedCursor}
                sceneView={sceneView}
                onPickReference={onPickReference}
                onMovePointFrom={(i, from) => updateTrace((t) => withFit({ ...t, points: (t.points ?? []).map((q, j) => (j === i ? { ...q, from } : q)) }), false)}
                onCheckpoint={history.checkpoint}
              />
            )}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {!plotting && scene.shapes.length === 0 && !detection && !align && (
                <div role="region" aria-label="Getting started" className="animate-drop pointer-events-none absolute top-3 left-1/2 z-20 max-w-md -translate-x-1/2 rounded-xl bg-tile/95 px-4 py-3 text-xs leading-relaxed text-white ">
                  <b>Draw your first area:</b> pick <b>Polygon</b> (or press <Kbd tone="inverse">P</Kbd>) and click its corners —
                  click the first point to close. Areas with clear edges: <b>Wand</b> (<Kbd tone="inverse">W</Kbd>), one click inside.
                  Each area&apos;s SVG path is in the right panel; <b>File → Download plots as an SVG file</b> exports them all.
                </div>
              )}
              {pendingCount > 0 && !detectBusy && (
                <div className="animate-drop absolute top-3 left-1/2 z-20 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-lg bg-tile/95 px-5 py-2.5 text-xs font-medium text-white ">
                  {pendingCount} {pendingNoun} found — not in your project until you add them
                  {toReplace.length > 0 && (
                    <label className="flex items-center gap-1 font-normal" title={`Removes the earlier results of the same kinds and adds these instead (${mod} Z undoes)`}>
                      <input type="checkbox" checked={replaceExisting} onChange={(e) => setReplaceExisting(e.target.checked)} />
                      replace the {replaceWhat} already here
                    </label>
                  )}
                  <button type="button" onClick={addDetected} className={PRIMARY_BUTTON}>
                    {replacing ? `Replace with ${pendingCount} ${pendingNoun}` : `Add ${pendingCount} ${pendingNoun}`}
                  </button>
                  <button type="button" onClick={clearDetection} className="cursor-pointer text-action-dark hover:underline">
                    Discard
                  </button>
                  {shownDetection?.meta && (
                    <div className="flex basis-full flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/15 pt-2 font-normal">
                      <span className="text-white/70">Review</span>
                      {plotting && imageView !== "overlay" && (
                        <button type="button" onClick={() => setImageView("overlay")} className="cursor-pointer rounded-md bg-white/15 px-3 py-0.5 hover:bg-white/25">
                          Compare on reference
                        </button>
                      )}
                      <span className="text-white/70">Nudge all</span>
                      <span className="flex items-center gap-0.5">
                        {(
                          [
                            [ArrowLeft, "left", -1, 0],
                            [ArrowUp, "up", 0, -1],
                            [ArrowDown, "down", 0, 1],
                            [ArrowRight, "right", 1, 0],
                          ] as const
                        ).map(([Icon, name, dx, dy]) => (
                          <button
                            key={name}
                            type="button"
                            aria-label={`Nudge all ${pendingNoun} ${name}`}
                            title="Shift+click = 5× bigger step"
                            onClick={(e) => {
                              const step = e.shiftKey ? 0.5 : 0.1;
                              nudgeDetection(dx * step, (dy * step * scene.width) / scene.height);
                            }}
                            className="flex size-6 cursor-pointer items-center justify-center rounded-md bg-white/15 hover:bg-white/25"
                          >
                            <Icon className="size-3.5" aria-hidden />
                          </button>
                        ))}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {!(plotting && sideBySide) && toolPanel}
              <EditorCanvas
                scene={canvasScene!}
                media={
                  scene.orbit && (
                    <OrbitVideo
                      key={scene.orbit.video}
                      orbit={scene.orbit}
                      frame={orbitWant}
                      onShown={(shown) => setOrbitAt((a) => ({ scene: scene.id, want: a.scene === scene.id ? a.want : 0, shown }))}
                    />
                  )
                }
                colorOf={colorOf}
                iconOf={iconOf}
                pinSizeOf={(s) => project.categories.find((c) => c.id === s.category)?.pinSize ?? 28}
                svgDiscs={!!project.contract}
                selectedIds={selectedIds}
                tool={tool}
                drawing={tool === "polygon" || tool === "wand" || tool === "pin" ? placeholderFor(scene.shapes, selectedIds, tool === "pin" ? "pin" : "polygon")?.label : undefined}
                traceOptions={traceOptions}
                plotting={plotting}
                view={plotting && !sideBySide ? imageView : "development"}
                source={source!}
                aligning={aligning}
                onAlignClick={onAlignClick}
                onPlacing={(next) => updateTrace((t) => ({ ...t, ...next }), false)}
                onMovePoint={(i, to) => updateTrace((t) => withFit({ ...t, points: (t.points ?? []).map((q, j) => (j === i ? { ...q, to } : q)) }), false)}
                showLabels={showLabels}
                align={align}
                detection={shownDetection}
                detectLimit={detectLimit}
                focusRequest={focusRequest}
                onSelect={select}
                onCreate={createShape}
                onEditShapes={(edits) =>
                  updateScene((s) => ({ ...s, shapes: s.shapes.map((sh) => (edits[sh.id] ? reshape(sh, edits[sh.id]) : sh)) }), false)
                }
                onCheckpoint={history.checkpoint}
                onAlignBox={(box) => setAlign((a) => (a ? { ...a, box } : a))}
                onStatus={say}
                onDetect={(point) => runDetect(point, traceOptions, detectLimit)}
                onToggleCandidate={(i) =>
                  setDetection((d) => {
                    if (!d) return d;
                    // Toggle what the user sees (with "replace", overlap skips don't count).
                    const overlap = new Set(d.overlap);
                    const shownExcluded = d.excluded.has(i) && !(replacing && overlap.has(i));
                    overlap.delete(i); // the user decided this one
                    const excluded = new Set(d.excluded);
                    if (shownExcluded) excluded.delete(i);
                    else excluded.add(i);
                    return { ...d, excluded, overlap };
                  })
                }
                onDetectLimit={(rect) => {
                  setDetectLimit(rect);
                  redetect(traceOptions, rect);
                }}
                onNumber={numberShape}
                cursor={plotting && sideBySide ? linkedCursor : undefined}
                sceneView={plotting && sideBySide ? sceneView : undefined}
                caption={plotting && sideBySide ? "Your image" : undefined}
              />
              {scene.orbit && (
                <OrbitTurn
                  frame={orbitWant}
                  frames={scene.orbit.frames}
                  onFrame={turnTo}
                  marks={selectedShapes.length === 1 ? selectedShapes[0].keys?.map((k) => k.frame) : undefined}
                  className="absolute top-3 left-3 z-10"
                />
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center text-ink-48">Add a scene (left panel) to start.</div>
        )}
      </div>

      {scene && (
      <div className="shrink-0 overflow-hidden transition-[width] duration-300 ease-out-soft" style={{ width: rightOpen ? 288 : 0 }} inert={!rightOpen}>
      <div className="flex h-full w-72">
        <ShapePanel
          project={project}
          scene={scene}
          selected={selectedShapes}
          onSelect={(id, additive) => {
            select([id], additive ? "toggle" : "replace");
            if (!additive) setFocusRequest((r) => ({ id, n: (r?.n ?? 0) + 1 }));
          }}
          onChange={(patch) => updateShapes(selectedIds, patch)}
          onStyle={(patch) => updateShapes(selectedIds, (sh) => ({ style: { ...sh.style, ...patch } }))}
          onRename={(id) => selectedShapes.length === 1 && renameShape(selectedShapes[0].id, id)}
          onReplacePrefix={replacePrefix}
          onDelete={deleteSelected}
          onCombine={combineSelected}
          onCopyFloors={canCopyFloors ? () => setCopyingFloors(true) : undefined}
          onClearSelection={() => setSelectedIds([])}
          frame={orbitShown}
          onFrame={turnTo}
          onAddRoute={addRoute}
        />
      </div>
      </div>
      )}

      </div>
      {jsonScope && scene && (
        <Modal onClose={() => setJsonScope(null)}>
        <JsonEditor
          project={project}
          scene={scene}
          selectedIds={selectedIds}
          scope={jsonScope}
          onScope={setJsonScope}
          onApply={(next, nextSceneId, nextSelection) => {
            history.set(next);
            if (nextSceneId) setSceneId(nextSceneId);
            if (nextSelection) setSelectedIds(nextSelection);
            setJsonScope(null);
            say("JSON applied — Save to keep it");
          }}
          onClose={() => setJsonScope(null)}
        />
        </Modal>
      )}

      {search && (
        <Modal onClose={() => setSearch(null)}>
          <CommandPalette commands={search} onClose={() => setSearch(null)} />
        </Modal>
      )}
      {shortcutsOpen && (
        <Modal onClose={() => setShortcutsOpen(false)}>
          <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />
        </Modal>
      )}

      {projectsOpen && (
        <Modal onClose={() => setProjectsOpen(false)}>
          <ProjectsDialog title={project.title} dirty={dirty} onSave={save} onLeave={() => (leaving.current = true)} onStatus={say} onClose={() => setProjectsOpen(false)} />
        </Modal>
      )}
      {copyingFloors && scene && (
        <Modal onClose={() => setCopyingFloors(false)}>
          <CopyFloorsDialog project={project} source={scene} shapes={selectedShapes.length ? selectedShapes : scene.shapes} onCopy={copyFloors} onClose={() => setCopyingFloors(false)} />
        </Modal>
      )}
      {progressOpen && (
        <Modal onClose={() => setProgressOpen(false)}>
          <ProgressDialog
            project={project}
            onClose={() => setProgressOpen(false)}
            onShow={(id, shape) => {
              setProgressOpen(false);
              if (shape) setRightOpen(true);
              showAt(id, shape);
            }}
          />
        </Modal>
      )}
      {guideOpen && (
        <Modal onClose={closeGuide}>
          <GuideDialog
            onClose={closeGuide}
            onNewProject={() => {
              closeGuide();
              void newProjectFlow();
            }}
          />
        </Modal>
      )}

      <Toast status={status} onDismiss={() => setStatus(null)} />
    </div>
  );
}
