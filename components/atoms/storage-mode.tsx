"use client";

import { setEditorStorage, type EditorStorage } from "@/lib/browser-store";

/**
 * Sets where this page keeps its work (lib/browser-store.ts): "files" in
 * `npm run dev`, "browser" on a deployed site or with `?browser`. Render it
 * first on the page, before anything that saves.
 */
export function StorageMode({ mode }: { mode: EditorStorage }) {
  setEditorStorage(mode);
  return null;
}
