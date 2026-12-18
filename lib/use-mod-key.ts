import { useSyncExternalStore } from "react";

const none = () => () => {};

/** The shortcut modifier as this computer writes it: "⌘" on a Mac, "Ctrl" elsewhere. */
export const useModKey = () =>
  useSyncExternalStore(none, () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"), () => "Ctrl");
