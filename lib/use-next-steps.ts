"use client";

import { useCallback, useEffect, useState } from "react";
import { nextSteps, type NextStep } from "./next-steps";
import type { Project, Scene } from "./types";

const HIDDEN = "editor-steps-hidden";
const PREVIEWED = "editor-previewed";

/**
 * State behind the editor's "What next?" list: whether it is shown (remembered
 * in this browser), whether the project was previewed (remembered for the tab,
 * by the title it was opened with) and saved in this session. `steps` is the
 * list with those ticks applied.
 */
export function useNextSteps(project: Project, scene: Scene | undefined, dirty: boolean, openedTitle: string) {
  // Hidden until localStorage is read, so a hidden list never flashes.
  const [hidden, setHidden] = useState(true);
  const [previewed, setPreviewed] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setHidden(!!localStorage.getItem(HIDDEN)), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setPreviewed(sessionStorage.getItem(PREVIEWED) === openedTitle), 0);
    return () => clearTimeout(t);
  }, [openedTitle]);

  const setShown = useCallback((show: boolean) => {
    if (show) localStorage.removeItem(HIDDEN);
    else localStorage.setItem(HIDDEN, "1");
    setHidden(!show);
  }, []);
  const markPreviewed = useCallback(() => {
    setPreviewed(true);
    sessionStorage.setItem(PREVIEWED, project.title);
  }, [project.title]);
  const markSaved = useCallback(() => setSaved(true), []);

  const steps: NextStep[] = nextSteps(project, scene, saved && !dirty).map((s) => (s.id === "preview" ? { ...s, done: previewed } : s));
  return { shown: !hidden, steps, setShown, markPreviewed, markSaved };
}
