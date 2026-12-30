import { useEffect } from "react";
import { useStored } from "./use-stored";

/** The editor's light or dark theme, as this browser last chose it. */
export function useTheme() {
  const [stored, store] = useStored("editor-theme");
  const dark = stored === "dark";
  return { dark, toggle: () => store(dark ? "light" : "dark") };
}

/** Puts the theme on the page while the editor is open; the viewer stays as it is. */
export function useApplyTheme() {
  const { dark } = useTheme();
  useEffect(() => {
    if (!dark) return;
    document.documentElement.dataset.theme = "dark";
    return () => void delete document.documentElement.dataset.theme;
  }, [dark]);
}
