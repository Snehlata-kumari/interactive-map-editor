/** Shared class recipes, so every floating control looks the same. Change the
 *  look of the whole app here. Colour tokens live in app/globals.css (@theme):
 *  black primary action, white / off-white surfaces, black ink, hairlines.
 *  Rounding: full pill = buttons, lg (8px) = inputs, xl (12px) = cards and panels. 1px borders, only very light shadows. */

export const SURFACE =
  "rounded-xl border border-hairline bg-surface text-ink shadow-[0_4px_16px_rgba(0,0,0,0.06)]";
export const PILL = `${SURFACE} flex h-9 items-center gap-2 px-3 text-sm`;
export const ICON_BUTTON =
  "flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-lg hover:bg-hover disabled:opacity-40";

/* ---- Actions ------------------------------------------------------------
 * Pick by what the action means, never by how it should look:
 *   PRIMARY_BUTTON  the one main action of a screen, panel or dialog
 *   BUTTON          any other action
 *   GHOST           toolbar actions, where an outline would be noise
 *   DANGER_BUTTON   deletes or discards
 *   LINK / LINK_MUTED   an action inside a sentence or a list
 *   ICON_ACTION / ICON_ACTION_DANGER   icon only, inside a row (needs aria-label)
 * `_LG` is the same action on the visitor's side, big enough to tap.
 * A recipe is complete: add layout classes (w-full, flex-1) to it, not colours. */
const ACTION = "inline-flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap font-medium disabled:cursor-default disabled:opacity-40";
const SMALL = "h-7 rounded-md text-xs";
const LARGE = "h-10 rounded-lg px-4 text-sm";
const FILLED = "bg-action text-white hover:brightness-90 disabled:hover:bg-action";
const OUTLINED = "border border-hairline-strong bg-surface text-ink hover:bg-parchment disabled:hover:bg-surface";
export const PRIMARY_BUTTON = `${ACTION} ${SMALL} px-3 ${FILLED}`;
export const BUTTON = `${ACTION} ${SMALL} px-2.5 ${OUTLINED}`;
export const DANGER_BUTTON = `${ACTION} ${SMALL} border border-hairline-strong bg-surface px-2.5 text-danger hover:border-danger hover:bg-danger/10`;
/** A DANGER_BUTTON after the first click, asking for the second. */
export const DANGER_BUTTON_ARMED = `${ACTION} ${SMALL} border border-danger bg-danger/10 px-2.5 text-danger`;
/** Actions on the dark banner over the canvas. */
export const ON_DARK_BUTTON = "cursor-pointer rounded-md bg-white/15 px-3 py-0.5 hover:bg-white/25";
export const ON_DARK_LINK = "cursor-pointer text-action-dark hover:underline";
export const PRIMARY_BUTTON_LG = `${ACTION} ${LARGE} ${FILLED}`;
export const BUTTON_LG = `${ACTION} ${LARGE} ${OUTLINED}`;
export const ICON_ACTION = "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-48 hover:bg-hover hover:text-ink disabled:cursor-default disabled:opacity-40";
export const ICON_ACTION_DANGER = "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-48 hover:bg-danger/10 hover:text-danger disabled:cursor-default disabled:opacity-40";

/** Figma-style field: soft fill, no border until hovered, a 1px black border when focused. */
export const INPUT =
  "h-7 w-full min-w-0 rounded-md border border-transparent bg-parchment px-2 text-xs text-ink outline-none placeholder:text-ink-48 hover:border-hairline-strong focus:border-action focus:bg-surface focus:shadow-[0_0_0_3px_rgba(8,114,201,0.15)]";
export const LABEL = "text-[12px] font-medium text-ink-48";
/** Panel section: flat, divided by a hairline, never a nested card. */
export const SECTION = "space-y-2 border-b border-hairline px-3 py-3";
export const SECTION_TITLE = "text-xs font-semibold text-ink";
/** One property: label on the left, control on the right. */
export const ROW = "grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2";
/** Segmented control (tool pickers, view switchers): soft track, raised white thumb. */
export const SEGMENTED = "inline-flex gap-0.5 rounded-md bg-parchment p-0.5";
export const SEGMENT = "cursor-pointer rounded px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-ink-48 hover:text-ink";
export const SEGMENT_ON = "cursor-pointer rounded bg-surface px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-ink shadow-[0_0_0_1px_var(--color-hairline-strong),0_1px_2px_rgba(0,0,0,0.08)]";
/** Quiet toolbar button: no border until hovered. */
export const GHOST =
  "inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-xs font-medium text-ink hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";
/** Modal dialog panel: solid (no see-through), one soft shadow to lift it off the dimmed page. */
export const DIALOG =
  "animate-pop rounded-xl border border-hairline bg-surface text-ink shadow-[0_16px_48px_rgba(0,0,0,0.18)]";
/** Inline text action ("clear", "restart", "Download JSON"): blue, underlined on hover. */
export const LINK = "cursor-pointer text-xs font-semibold text-action-focus hover:underline disabled:cursor-default disabled:opacity-40 disabled:no-underline";
/** The same, for a secondary action next to a primary one. */
export const LINK_MUTED = "cursor-pointer text-xs font-medium text-ink-48 hover:text-ink hover:underline disabled:cursor-default disabled:opacity-40";
/** Small explanatory text under a control. */
export const HINT = "text-[12px] leading-snug text-ink-48";
