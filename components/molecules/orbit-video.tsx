"use client";

import { useEffect, useRef } from "react";
import { imageUrl } from "@/lib/browser-store";
import type { Orbit } from "@/lib/types";

/**
 * An orbit scene's video (scene.orbit), held still on `frame`: seeks one frame
 * at a time and reports each once it is on screen (`onShown`), so the shapes
 * are placed on the frame the visitor actually sees. Key it by the video.
 */
export function OrbitVideo({ orbit, frame, onShown }: {
  orbit: Orbit;
  frame: number;
  onShown: (frame: number) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const seek = useRef({ busy: false, want: 0, shown: -1 });
  const shown = useRef(onShown);
  useEffect(() => {
    shown.current = onShown;
  });

  useEffect(() => {
    const v = ref.current!, s = seek.current;
    s.want = Math.min(orbit.frames - 1, Math.max(0, Math.round(frame)));
    const go = () => {
      if (s.busy || !(v.duration > 0) || s.want === s.shown) return;
      s.busy = true;
      const f = s.want;
      v.addEventListener("seeked", () => {
        s.busy = false;
        s.shown = f;
        shown.current(f);
        go(); // catch up with where it was turned meanwhile
      }, { once: true });
      v.currentTime = ((f + 0.5) / orbit.frames) * v.duration;
    };
    if (v.readyState >= 1) go();
    else v.addEventListener("loadedmetadata", go, { once: true });
  }, [frame, orbit.frames]);

  return (
    <video
      ref={ref}
      src={imageUrl(orbit.video)}
      muted
      playsInline
      preload="auto"
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full object-fill"
    />
  );
}
