import { EXAMPLE_BRAND } from "@/lib/colours";
import { createContext } from "react";
import { INPUT } from "@/components/atoms/styles";
import type { ContractTemplate } from "@/lib/templates/manifest";

/** Form fields are outlined and a little taller than the editor's: they sit on a white page, and there are many. */
export const FORM_INPUT = `${INPUT} !h-8 !border-hairline-strong !bg-surface focus:!border-action`;

/** Off on a fresh form, so nothing is red before it is touched; on once the user asks what is missing. */
export const ShowMissing = createContext(false);

/** Scrolls to the part of the form an issue is about, opens what hides it and puts the cursor there. */
export function goToIssue(path: string, sectionId: string) {
  const found = document.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
  const el = found ?? document.getElementById(sectionId);
  if (!el) return;
  for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
  // In a collapsible card, the card's own fields, not the delete button in its header.
  const body = (el instanceof HTMLDetailsElement && el.querySelector<HTMLElement>(":scope > div")) || el;
  const target = body.querySelector<HTMLElement>('input:not([type="file"]), textarea, button[aria-haspopup]') ?? body.querySelector<HTMLElement>("button");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: found ? "center" : "start", behavior: calm ? "auto" : "smooth" });
  if (found) target?.focus({ preventScroll: true });
  el.animate([{ boxShadow: "0 0 0 3px var(--color-action-dark)" }, { boxShadow: "0 0 0 3px transparent" }], { duration: 1600, easing: "ease-in" });
}

/** Example text by field id, then by kind. A placeholder shows the shape of an answer; the label still names the field. */
const BY_ID: Record<string, string> = {
  name: "e.g. Marina Residences",
  developer: "e.g. Harbour Developments",
  location: "e.g. Dubai Marina, Dubai",
  tagline: "e.g. Life on the water",
  description: "Two or three sentences about the project",
  website: "https://www.example.com",
  phone: "+971 4 123 4567",
  whatsapp: "+971 50 123 4567",
  email: "sales@example.com",
  brand: EXAMPLE_BRAND,
  area: "e.g. 1250",
  interior: "e.g. 1050",
  balcony: "e.g. 200",
  price: "e.g. 1500000",
  floor: "e.g. 12",
  bedrooms: "e.g. 2",
};
const BY_KIND: Record<string, string> = {
  url: "https://…",
  email: "name@example.com",
  tel: "+971 …",
  color: EXAMPLE_BRAND,
  number: "e.g. 10",
  value: "e.g. 10",
  longtext: "Write a few sentences…",
  json: '[{ "name": "…" }]',
  text: "Type here…",
};

export function placeholderFor(field: ContractTemplate["fields"][string][number]) {
  if (typeof field.default === "string" || typeof field.default === "number") return String(field.default);
  return BY_ID[field.id] ?? BY_KIND[field.kind] ?? BY_KIND.text;
}
