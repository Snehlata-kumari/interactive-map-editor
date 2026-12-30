"use client";

import { SELECTED_STROKE } from "@/lib/colours";
import { centroid, toSvgPoints } from "@/lib/geometry";
import { PinIcon } from "@/components/atoms/pin-icon";
import type { ResolvedStyle } from "@/lib/style";
import type { Shape } from "@/lib/types";

interface Props {
  shapes: Shape[];
  /** Final look of each shape (lib/style.ts resolveStyle). */
  styleOf: (shape: Shape) => ResolvedStyle;
  /** Current zoom — pins and labels are counter-scaled so they stay the same size. */
  zoom: number;
  /** The svg's viewBox + style from usePanZoom (zoom cancelled, so outline widths are true screen px). */
  overlay: { viewBox: string; style: React.CSSProperties };
  selectedId?: string;
  /** The image's size on screen in px (zoom included): pin labels that would collide shrink to dots. */
  stage?: { width: number; height: number };
  onActivate: (shape: Shape) => void;
  onHover: (shape: Shape | null, clientX: number, clientY: number) => void;
}

/**
 * Draws a scene's shapes over the image. Polygons/lines live in one
 * <svg viewBox="0 0 100 100"> stretched over the image (so percent points
 * map 1:1); pins and labels are HTML so they stay a fixed size on screen.
 *
 * Every clickable shape is a focusable button: Tab to it, Enter/Space opens it.
 */
export function ShapeLayer({ shapes, styleOf, zoom, overlay, selectedId, stage, onActivate, onHover }: Props) {
  const drawn = shapes.map((shape) => ({ shape, style: styleOf(shape) })).filter(({ style }) => style.visible);

  // Name pins are placed one by one (the selected one first, then those that open
  // another view); a label that would cover one already placed becomes a dot.
  const crowded = new Set<string>();
  if (stage?.width) {
    const taken: { left: number; right: number; top: number; bottom: number }[] = [];
    const rank = (s: Shape) => (s.id === selectedId ? 0 : s.link ? 1 : 2);
    for (const { shape, style } of drawn.filter(({ shape, style }) => shape.kind === "pin" && !style.icon && style.label !== "none").sort((a, b) => rank(a.shape) - rank(b.shape))) {
      const [x, y] = centroid(shape.points);
      const size = Number(style.labelSize) || 12;
      const width = (shape.label || shape.id).length * size * 0.58 + 22;
      const bottom = (y / 100) * stage.height - 8;
      const box = { left: (x / 100) * stage.width - width / 2, right: (x / 100) * stage.width + width / 2, top: bottom - size - 12, bottom };
      if (taken.some((t) => box.left < t.right && box.right > t.left && box.top < t.bottom && box.bottom > t.top)) crowded.add(shape.id);
      else taken.push(box);
    }
  }

  const interactive = (shape: Shape) => ({
    "data-shape": shape.id,
    role: "button",
    tabIndex: 0,
    "aria-label": shape.label || shape.id,
    onClick: () => onActivate(shape),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onActivate(shape);
      }
    },
    onPointerMove: (e: React.PointerEvent) => onHover(shape, e.clientX, e.clientY),
    onPointerLeave: (e: React.PointerEvent) => onHover(null, e.clientX, e.clientY),
    // Keyboard users get the same name tag, at the middle of the shape.
    onFocus: (e: React.FocusEvent) => {
      if (!e.currentTarget.matches(":focus-visible")) return;
      const r = e.currentTarget.getBoundingClientRect();
      onHover(shape, r.left + r.width / 2, r.top + r.height / 2);
    },
    onBlur: () => onHover(null, 0, 0),
  });

  return (
    <>
      <svg viewBox={overlay.viewBox} preserveAspectRatio="none" style={overlay.style}>
        {drawn.map(({ shape, style }) => {
          if (shape.kind === "pin") return null;
          const selected = shape.id === selectedId;
          // Opacities go through CSS variables so globals.css can switch to
          // the hover value on :hover / :focus-visible.
          // A width that grows with zoom: the style's width is the one at zoom 1.
          const grow = style.scaleWithZoom ? zoom : 1;
          const vars = {
            "--fill-opacity": selected ? Math.max(style.hoverFillOpacity, style.fillOpacity) : style.fillOpacity,
            "--hover-fill-opacity": style.hoverFillOpacity,
            "--hover-fill": style.hoverFill,
            "--hover-stroke": style.hoverStroke,
            "--hover-stroke-width": style.hoverStrokeWidth * grow,
          } as React.CSSProperties;
          const stroke = {
            stroke: selected ? SELECTED_STROKE : style.stroke,
            strokeWidth: (selected ? Math.max(2.5, style.strokeWidth) : style.strokeWidth) * grow,
            strokeOpacity: style.strokeOpacity,
            strokeDasharray: style.dash || undefined,
            vectorEffect: "non-scaling-stroke" as const,
          };
          return shape.kind === "line" ? (
            <polyline
              key={shape.id}
              points={toSvgPoints(shape.points)}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              {...stroke}
              stroke={selected ? SELECTED_STROKE : style.stroke}
              className="shape cursor-pointer"
              {...interactive(shape)}
            />
          ) : (
            <polygon
              key={shape.id}
              points={toSvgPoints(shape.points)}
              fill={style.fill}
              style={vars}
              {...stroke}
              className="shape cursor-pointer"
              {...interactive(shape)}
            />
          );
        })}
      </svg>

      {/* Always-on labels (style.label = "always") */}
      {drawn
        .filter(({ shape, style }) => style.label === "always" && shape.kind !== "pin")
        .map(({ shape, style }) => {
          const [x, y] = centroid(shape.points);
          return (
            <div key={shape.id} className="pointer-events-none absolute" style={{ left: `${x}%`, top: `${y}%` }}>
              <div
                className="font-medium whitespace-nowrap text-shadow-label"
                style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, color: style.labelColor, fontSize: style.labelSize }}
              >
                {shape.label || shape.id}
              </div>
            </div>
          );
        })}

      {drawn
        .filter(({ shape }) => shape.kind === "pin")
        .map(({ shape, style }) => {
          const [x, y] = centroid(shape.points);
          return (
            <div
              key={shape.id}
              className="absolute"
              style={{ left: `${x}%`, top: `${y}%`, transform: `scale(${1 / zoom})`, transformOrigin: "0 0" }}
            >
              {style.icon ? (
                // An icon sits centred on its spot; the name shows on hover (or always, with label: "always").
                <div className="shape flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center rounded-full" {...interactive(shape)}>
                  <PinIcon icon={style.icon} color={style.fill} size={style.iconSize} className="drop-shadow-pin" />
                  {style.label === "always" && (
                    <span
                      className="pointer-events-none absolute top-full mt-0.5 font-medium whitespace-nowrap text-shadow-label"
                      style={{ color: style.labelColor, fontSize: style.labelSize }}
                    >
                      {shape.label || shape.id}
                    </span>
                  )}
                </div>
              ) : (
                <div className="shape -translate-x-1/2 -translate-y-full cursor-pointer" {...interactive(shape)}>
                  {crowded.has(shape.id) ? (
                    <div className="mx-auto size-4 rounded-full border-2 border-on-fill shadow-md" style={{ background: style.fill }} />
                  ) : (
                    <div
                      className="flex items-center gap-1 rounded-full border-2 border-on-fill px-2 py-0.5 font-medium whitespace-nowrap shadow-md"
                      style={{ background: style.fill, color: style.labelColor, fontSize: style.labelSize }}
                    >
                      {style.label === "none" ? "" : shape.label || shape.id}
                    </div>
                  )}
                  <div className="mx-auto h-2 w-0.5 bg-on-fill" />
                </div>
              )}
            </div>
          );
        })}
    </>
  );
}
