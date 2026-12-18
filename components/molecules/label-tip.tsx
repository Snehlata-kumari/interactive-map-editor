"use client";

import { useEffect, useId, useRef } from "react";
import { LABEL } from "@/components/atoms/styles";
import { Tip } from "@/components/molecules/tooltip";

/**
 * A field's label that explains itself: dotted underline, and on hover a tip
 * saying what the field does. The same text is the field's accessible
 * description (not part of its name), so screen readers get it too. It is not
 * a Tab stop, so the field's own input stays the only one. Use inside a
 * <label>. `truncate` cuts a long label to one line (template field names);
 * otherwise it wraps.
 */
export function LabelTip({ label, help, align = "start", truncate = false }: { label: string; help: string; align?: "start" | "center" | "end"; truncate?: boolean }) {
  const id = useId();
  const note = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // Point the label's field at the description. Outside a <label> there is no field,
    // so the text stays readable in place instead.
    const el = note.current;
    const control = el?.closest("label")?.control;
    if (!el || !control) return;
    const had = control.getAttribute("aria-describedby");
    control.setAttribute("aria-describedby", had ? `${had} ${id}` : id);
    el.setAttribute("aria-hidden", "true");
    return () => {
      el.removeAttribute("aria-hidden");
      if (had) control.setAttribute("aria-describedby", had);
      else control.removeAttribute("aria-describedby");
    };
  }, [id]);
  return (
    <Tip label={label} detail={help} align={align} className="min-w-0">
      <span title={label} className={`${LABEL} min-w-0 cursor-help ${truncate ? "truncate" : ""} underline decoration-dotted underline-offset-2`}>
        {label}
        <span ref={note} id={id} className="sr-only">
          {help}
        </span>
      </span>
    </Tip>
  );
}
