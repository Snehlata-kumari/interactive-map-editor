"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/molecules/error-state";
import { Spinner } from "@/components/atoms/spinner";
import { imageUrl } from "@/lib/browser-store";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { isRoute } from "@/lib/routes";
import { routeSettings } from "@/contract/routes.ts";
import { SceneVideo } from "@/components/atoms/scene-video";
import { OrbitTurn } from "@/components/molecules/orbit-turn";
import { OrbitVideo } from "@/components/molecules/orbit-video";
import { placeOnOrbit } from "@/lib/orbit-shapes";
import { useOrbitDrag } from "@/lib/use-orbit-drag";
import { boundingBox, centroid } from "@/lib/geometry";
import { ancestry } from "@/lib/scene-tree";
import { categoryColor, resolveStyle } from "@/lib/style";
import type { Project, Shape } from "@/lib/types";
import { usePanZoom } from "@/lib/use-pan-zoom";
import { ArrowLeft, Pause, Play, Maximize, Minus, Pencil, Plus } from "lucide-react";
import { BUTTON_LG, SURFACE } from "@/components/atoms/styles";
import { DetailsCard } from "./details-card";
import { RouteLayer } from "./route-layer";
import { ShapeLayer } from "./shape-layer";
import { ViewerSearch } from "./viewer-search";

const ZOOM_BUTTON = "flex size-10 cursor-pointer items-center justify-center hover:bg-hover";

interface Props {
  project: Project;
  sceneId: string;
  /** Called after the zoom-in / zoom-out animation: show this scene. */
  onNavigate: (sceneId: string) => void;
  /** Called as soon as a navigation starts (route mode prefetches here). */
  onPrefetch?: (sceneId: string) => void;
  /** Handle + / − / 0 / arrows anywhere on the page (full-screen use).
   *  Otherwise only while focus is inside the map. */
  globalKeys?: boolean;
  /** Dev only: link back to the editor for this scene (shows a button, and a
   *  note when the scene has no plots yet). */
  editorHref?: string;
}

/** Resolves after `ms` — a fallback so navigation never waits on an animation
 *  that can't finish (GSAP runs on requestAnimationFrame, which browsers pause
 *  in background tabs). */
const after = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One scene: the image, its shapes, and all the chrome around it. Fills its
 * parent (give the parent a size). Knows nothing about routing — use
 * <InteractiveMap>, which decides whether a scene change is a URL change or
 * just a state change.
 */
export function SceneViewer({ project, sceneId, onNavigate, onPrefetch, globalKeys = false, editorHref }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scene = project.scenes.find((s) => s.id === sceneId)!;
  const trail = useMemo(() => ancestry(project, sceneId), [project, sceneId]);
  const { containerRef, handlers, fit, transform, overlay, view, zoomAt, panBy, reset, animateTo, wasDrag } = usePanZoom({ aspect: scene.width / scene.height });
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Shape | null>(null);
  const [hovered, setHovered] = useState<{ shape: Shape; x: number; y: number } | null>(null);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(new Set());
  // The one-line "how to use this" goes at the first touch of the map.
  const [hintGone, setHintGone] = useState(false);
  // The visitor's own play / pause; until then the video follows the system's motion setting.
  const [playChoice, setPlayChoice] = useState<boolean>();
  const still = useReducedMotion();
  const videoPlaying = playChoice ?? !still;

  const sceneCategories = useMemo(
    () => project.categories.filter((c) => scene.shapes.some((s) => s.category === c.id && !s.hidden)),
    [project.categories, scene.shapes],
  );
  // Orbit scenes: the frame asked for (drag / turn bar) and the one on screen,
  // which the units are placed on. Kept per scene, so a new scene starts at 0.
  const [orbitAt, setOrbitAt] = useState({ scene: "", want: 0, shown: 0 });
  const orbitWant = orbitAt.scene === sceneId ? orbitAt.want : 0;
  const orbitShown = orbitAt.scene === sceneId ? orbitAt.shown : 0;
  const turnTo = (want: number) => setOrbitAt((a) => ({ scene: sceneId, want, shown: a.scene === sceneId ? a.shown : 0 }));
  const visibleShapes = useMemo(() => {
    const shown = scene.shapes.filter((s) => !s.hidden && !(s.category && hiddenCategories.has(s.category)));
    return scene.orbit ? placeOnOrbit(scene.orbit, shown, orbitShown) : shown;
  }, [scene.shapes, scene.orbit, hiddenCategories, orbitShown]);
  useOrbitDrag(frameRef, { frames: scene.orbit?.frames ?? 0, frame: orbitWant, enabled: view.k <= 1.02, onFrame: turnTo });
  const styleOf = (shape: Shape) => resolveStyle(project, scene, shape);
  // Routes aren't places: they show once the visitor picks where they lead.
  const places = visibleShapes.filter((s) => !isRoute(s));
  const routesTo = (id: string) =>
    routeSettings(project.routes).visible ? visibleShapes.filter(isRoute).filter((r) => r.route.to === id && places.some((p) => p.id === r.route.from)) : [];
  const shownRoutes = selected ? routesTo(selected.id) : [];

  // A cached image can finish loading before React hydrates and attaches
  // onLoad — catch that case too.
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);

  // Arrival: settle in from slightly zoomed + faded once the image is ready.
  useEffect(() => {
    if (!loaded || !frameRef.current || reducedMotion()) return;
    gsap.fromTo(
      frameRef.current,
      { scale: 1.06, opacity: 0, filter: "blur(6px)" },
      { scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.55, ease: "power2.out", clearProps: "all" },
    );
  }, [loaded]);

  /** Zoom into the shape, fade, then load its linked scene. */
  const enter = async (shape: Shape) => {
    const target = shape.link;
    if (!target) return;
    onPrefetch?.(target);
    if (!reducedMotion()) {
      const [cx, cy] = centroid(shape.points);
      const box = boundingBox(shape.points);
      const k = Math.min(8, Math.max(2, 60 / Math.max(box.width, box.height, 1)));
      gsap.to(frameRef.current, { opacity: 0, filter: "blur(4px)", duration: 0.45, delay: 0.2 });
      await Promise.race([animateTo({ cx, cy, k }, 0.65), after(900)]);
    }
    onNavigate(target);
  };

  /** Back out to a parent scene. */
  const leave = (target: string) => {
    if (reducedMotion()) return onNavigate(target);
    const done = new Promise<void>((resolve) =>
      gsap.to(frameRef.current, { scale: 0.94, opacity: 0, duration: 0.35, ease: "power2.in", onComplete: resolve }),
    );
    Promise.race([done, after(600)]).then(() => onNavigate(target));
  };

  const activate = (shape: Shape) => {
    const hasDetails = !!(shape.description || shape.image || shape.url || Object.keys(shape.info ?? {}).length);
    if (hasDetails || routesTo(shape.id).length) setSelected(shape);
    else if (shape.link) enter(shape);
  };

  // Keyboard: + / - / 0 zoom, arrows pan, Escape closes the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (!globalKeys && !rootRef.current?.contains(document.activeElement)) return;
      if (e.key === "Escape") setSelected(null);
      else if (e.key === "+" || e.key === "=") zoomAt(1.4);
      else if (e.key === "-") zoomAt(1 / 1.4);
      else if (e.key === "0") reset();
      else if (e.key.startsWith("Arrow") && !(e.target as HTMLElement).closest("[data-shape]")) {
        const step = 80;
        panBy(
          e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0,
          e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0,
        );
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomAt, panBy, reset, globalKeys]);

  const parent = trail.length > 1 ? trail[trail.length - 2] : undefined;

  /** What "Find" lists: the places on this view, then the other views. */
  const findable = [
    ...places.map((shape) => {
      const category = project.categories.find((c) => c.id === shape.category);
      return {
        id: `shape-${shape.id}`,
        label: shape.label || shape.id,
        detail: category?.label,
        color: category && categoryColor(project, category),
        run: () => {
          const [cx, cy] = centroid(shape.points);
          setHintGone(true);
          void animateTo({ cx, cy, k: 3 }, reducedMotion() ? 0 : 0.6);
          setSelected(shape);
        },
      };
    }),
    ...project.scenes.filter((s) => s.id !== sceneId).map((s) => ({ id: `scene-${s.id}`, label: s.title, detail: "View", run: () => leave(s.id) })),
  ];

  return (
    // tabIndex -1: clicking the map focuses it, so its keyboard shortcuts
    // apply to this map only when it's embedded in a bigger page.
    <div ref={rootRef} tabIndex={-1} className="viewer-ui relative h-full w-full overflow-hidden bg-tile outline-none select-none">
      <h2 className="sr-only">{scene.title}</h2>

      <div ref={frameRef} className="absolute inset-0">
        <div
          ref={containerRef}
          {...handlers}
          onPointerDownCapture={() => setHintGone(true)}
          onWheelCapture={() => setHintGone(true)}
          className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        >
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{ width: fit.width, height: fit.height, transform: transform }}
          >
            {/* Plain <img>: the stage zooms up to 10x, so it needs the full-size
                file, not a viewport-sized next/image variant. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              key={attempt}
              src={imageUrl(scene.image)}
              alt=""
              draggable={false}
              onLoad={() => {
                setFailed(false);
                setLoaded(true);
              }}
              onError={() => {
                setFailed(true);
                setLoaded(true);
              }}
              className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${loaded && !failed ? "opacity-100" : "opacity-0"}`}
            />
            {scene.video && <SceneVideo src={scene.video} playing={videoPlaying} />}
            {scene.orbit && (
              <OrbitVideo
                key={scene.orbit.video}
                orbit={scene.orbit}
                frame={orbitWant}
                onShown={(shown) => setOrbitAt((a) => ({ scene: sceneId, want: a.scene === sceneId ? a.want : 0, shown }))}
              />
            )}
            {shownRoutes.length > 0 && (
              <RouteLayer key={selected!.id} routes={shownRoutes} settings={project.routes} aspect={scene.width / scene.height} zoom={view.k} overlay={overlay} />
            )}
            <ShapeLayer
              shapes={places}
              styleOf={styleOf}
              zoom={view.k}
              overlay={overlay}
              selectedId={selected?.id}
              stage={{ width: fit.width * view.k, height: fit.height * view.k }}
              onActivate={(s) => !wasDrag() && activate(s)}
              onHover={(shape, x, y) => setHovered(shape ? { shape, x, y } : null)}
            />
          </div>
        </div>
      </div>

      {!loaded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-on-fill/80">
          <Spinner className="size-8" />
        </div>
      )}
      {failed && (
        <div className="apple-ui absolute inset-0 z-10 flex items-center justify-center bg-tile/90 p-4">
          <ErrorState
            title="This image couldn't load"
            message={`${scene.title}: the file is missing or the connection dropped.`}
            onRetry={() => {
              setFailed(false);
              setLoaded(false);
              setAttempt((n) => n + 1);
            }}
            retryLabel="Retry"
          />
        </div>
      )}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className={`absolute top-4 left-4 flex h-10 max-w-[calc(100%-8rem)] items-center gap-1 pr-3 text-sm ${parent ? "pl-1" : "pl-3"} ${SURFACE}`}>
        {parent && (
          <button type="button" onClick={() => leave(parent.id)} className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-hover" aria-label={`Back to ${parent.title}`}>
            <ArrowLeft className="size-4" aria-hidden />
          </button>
        )}
        <ol className="flex min-w-0 items-center gap-1.5">
          {trail.map((s, i) => (
            // A phone has room for where you are; the arrow goes back.
            <li key={s.id} className={`min-w-0 items-center gap-1.5 ${i === trail.length - 1 ? "flex" : "hidden sm:flex"}`}>
              {i > 0 && <span className="hidden text-ink-48 sm:inline" aria-hidden>/</span>}
              {i === trail.length - 1 ? (
                <span aria-current="page" className="truncate font-semibold">{s.title}</span>
              ) : (
                <button type="button" className="cursor-pointer truncate rounded text-ink-48 hover:text-ink hover:underline" onClick={() => leave(s.id)}>
                  {s.title}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="absolute top-4 right-4 z-20 flex gap-2">
        {editorHref && (
          <button
            type="button"
            onClick={() => {
              // Opened by the editor's Preview: close this tab and go back to it.
              if (window.opener && !window.opener.closed) {
                window.opener.focus();
                window.close();
              } else window.location.href = editorHref;
            }}
            className={BUTTON_LG}
            aria-label="Back to editor"
          >
            <Pencil className="size-4" aria-hidden /> <span className="hidden sm:inline">Back to editor</span>
          </button>
        )}
        {scene.video && (
          <button type="button" onClick={() => setPlayChoice(!videoPlaying)} className={BUTTON_LG} aria-label={videoPlaying ? "Pause video" : "Play video"}>
            {videoPlaying ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
        )}
        {findable.length > 6 && <ViewerSearch key={sceneId} items={findable} />}
      </div>

      {editorHref && loaded && !scene.shapes.some((s) => !s.hidden) && (
        <div className={`absolute bottom-20 left-1/2 max-w-md -translate-x-1/2 px-4 py-3 text-center text-sm ${SURFACE}`}>
          <b>No areas on this scene yet.</b> In the editor: Auto-detect → <b>Add … areas</b> (or draw them), then <b>Save</b>.
        </div>
      )}

      {!hintGone && loaded && !failed && !selected && places.length > 0 && (
        <p className="pointer-events-none absolute top-16 left-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-tile/90 px-4 py-2 text-center text-xs text-on-fill">
          Choose a marked place for details · drag to move · scroll or pinch to zoom
        </p>
      )}

      {scene.orbit && (
        <OrbitTurn frame={orbitWant} frames={scene.orbit.frames} onFrame={turnTo} className="absolute bottom-4 left-1/2 -translate-x-1/2" />
      )}

      {/* Legend + filter: each chip shows or hides one kind of place. */}
      {sceneCategories.length > 0 && (
        <div role="group" aria-label="Show on the map" className={`absolute left-4 flex max-w-[calc(100%-5.5rem)] flex-wrap gap-1.5 ${scene.orbit ? "bottom-20" : "bottom-4"}`}>
          {sceneCategories.map((c) => {
            const off = hiddenCategories.has(c.id);
            const color = categoryColor(project, c);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={!off}
                title={off ? `Show ${c.label}` : `Hide ${c.label}`}
                onClick={() =>
                  setHiddenCategories((prev) => {
                    const next = new Set(prev);
                    if (off) next.delete(c.id);
                    else next.add(c.id);
                    return next;
                  })
                }
                className={`flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-medium shadow-lift ${off ? "border-hairline bg-surface/70 text-ink-48" : "border-hairline-strong bg-surface text-ink hover:bg-parchment"}`}
              >
                <span className="size-3 rounded-full border-2" style={{ borderColor: color, background: off ? "transparent" : color }} aria-hidden />
                <span className={off ? "line-through" : ""}>{c.label}</span>
                <span className="text-xs text-ink-48">{scene.shapes.filter((s) => s.category === c.id && !s.hidden).length}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Zoom controls */}
      <div className={`absolute right-4 bottom-4 flex flex-col overflow-hidden ${SURFACE}`}>
        <button type="button" className={ZOOM_BUTTON} onClick={() => zoomAt(1.4)} aria-label="Zoom in" title="Zoom in (+)"><Plus className="size-4" aria-hidden /></button>
        <button type="button" className={ZOOM_BUTTON} onClick={() => zoomAt(1 / 1.4)} aria-label="Zoom out" title="Zoom out (−)"><Minus className="size-4" aria-hidden /></button>
        <button type="button" className={ZOOM_BUTTON} onClick={reset} aria-label="Reset zoom" title="Fit to screen (0)"><Maximize className="size-4" aria-hidden /></button>
      </div>

      {/* Tooltip */}
      {hovered && !selected && styleOf(hovered.shape).label !== "none" && (
        <div
          className="pointer-events-none fixed z-20 rounded-lg bg-tile/95 px-2.5 py-1.5 text-xs text-on-fill"
          style={{ left: hovered.x + 14, top: hovered.y + 14 }}
        >
          <div className="font-medium">{hovered.shape.label || hovered.shape.id}</div>
          {hovered.shape.category && (
            <div className="text-on-fill/70">{project.categories.find((c) => c.id === hovered.shape.category)?.label}</div>
          )}
        </div>
      )}

      {selected && (
        <DetailsCard
          shape={selected}
          category={project.categories.find((c) => c.id === selected.category)}
          linkTitle={project.scenes.find((s) => s.id === selected.link)?.title}
          onClose={() => setSelected(null)}
          onEnter={() => {
            setSelected(null);
            enter(selected);
          }}
        />
      )}
    </div>
  );
}
