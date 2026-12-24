/** The label styles of one place, in words: the Inspector and the New project form. */
import { PIN_STYLES } from "./amenities";

export const AREA_LABELS = [
  { value: "none", label: "On hover only" },
  { value: "tag", label: "Always, on the area" },
  { value: "callout", label: "Always, as a card above it" },
];
export const PIN_LABELS: { value: string; label: string }[] = [...PIN_STYLES, { value: "card", label: "Photo card with a button" }];

export const labelStyleName = (id: string) => [...AREA_LABELS, ...PIN_LABELS].find((x) => x.value === id)?.label ?? id;
