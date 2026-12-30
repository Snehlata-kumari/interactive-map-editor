"use client";

import { useEffect, useRef } from "react";
import { imageUrl } from "@/lib/browser-store";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** A scene's looping video over its image (scene.video), in the editor and the
 *  viewer. Muted, so browsers let it play by itself; shapes are drawn on top.
 *  `playing` unset: plays unless the system asks for less motion. */
export function SceneVideo({ src, playing }: { src: string; playing?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const still = useReducedMotion();
  const play = playing ?? !still;
  useEffect(() => {
    if (play) void ref.current?.play().catch(() => {}); // refused: the first frame stays
    else ref.current?.pause();
  }, [play, src]);
  return (
    <video
      key={src}
      ref={ref}
      src={imageUrl(src)}
      muted
      loop
      playsInline
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full object-fill"
    />
  );
}
