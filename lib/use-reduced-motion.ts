import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const subscribe = (changed: () => void) => {
  const q = query();
  q.addEventListener("change", changed);
  return () => q.removeEventListener("change", changed);
};

/** The visitor asked their system for less motion. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => query().matches, () => false);
