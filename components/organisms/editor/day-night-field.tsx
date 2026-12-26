"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { X } from "lucide-react";
import { useState } from "react";
import { BUTTON, HINT, ICON_ACTION_DANGER, LABEL } from "@/components/atoms/styles";
import { imageUrl } from "@/lib/browser-store";
import { type Film, filmOf, type Time, withFilm } from "@/lib/scene-films";
import { uploadFilm } from "@/lib/scene-image";
import type { Scene } from "@/lib/types";

const TIMES: { id: Time; label: string }[] = [{ id: "day", label: "Day" }, { id: "night", label: "Night" }];

/** Scene settings: "Day / night view". Ticked, the client uploads a day and / or a
 *  night video; visitors pick one from cards at the bottom of the POC site.
 *  Unticked, they are taken off (and come back if it's ticked again before leaving the scene). */
export function DayNightField({ films, onChange, onStatus }: {
  films: Scene["films"];
  onChange: (films: NonNullable<Scene["films"]>) => void;
  onStatus: (message: string, error?: boolean) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState<Time>();
  const [taken, setTaken] = useState<Partial<Record<Time, Film>>>({});
  const day = filmOf(films, "day"), night = filmOf(films, "night");
  const on = opened || !!day || !!night;

  const toggle = (next: boolean) => {
    setOpened(next);
    if (next) {
      if (taken.day || taken.night) onChange(TIMES.reduce((all, { id }) => (taken[id] ? withFilm(all, id, taken[id]) : all), films ?? []));
    } else if (day || night) {
      setTaken({ day, night });
      onChange(withFilm(withFilm(films, "day", undefined), "night", undefined));
    }
  };
  const pick = async (time: Time, file: File) => {
    setBusy(time);
    try {
      onChange(withFilm(films, time, await uploadFilm(file)));
      onStatus(`${time === "day" ? "Day" : "Night"} video added. Save, then see it with View on POC.`);
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
        <Checkbox checked={on} disabled={!!busy} onCheckedChange={(isOn) => toggle(isOn === true)} />
        Day / night view
      </label>
      {on && (
        <>
          {TIMES.map(({ id, label }) => {
            const film = id === "day" ? day : night;
            return (
              <div key={id} className="flex items-center gap-2">
                <span className="relative h-9 w-16 shrink-0 overflow-hidden rounded-md bg-parchment shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {film?.poster && <img src={imageUrl(film.poster)} alt="" className="h-full w-full object-cover" />}
                </span>
                <span className={`${LABEL} w-9`}>{label}</span>
                <label className={`${BUTTON} flex-1 ${busy ? "opacity-50" : ""}`}>
                  {busy === id ? "Adding…" : film ? "Replace" : "+ Add video"}
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    aria-label={`${label} video`}
                    hidden
                    disabled={!!busy}
                    onChange={(e) => e.target.files?.[0] && pick(id, e.target.files[0]).finally(() => (e.target.value = ""))}
                  />
                </label>
                {film && (
                  <button type="button" className={ICON_ACTION_DANGER} disabled={!!busy} aria-label={`Remove the ${id} video`} title="Remove" onClick={() => { setOpened(true); onChange(withFilm(films, id, undefined)); }}>
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
          <p className={HINT}>MP4 or WebM; one of them is enough. Visitors switch between the scene and these videos with cards at the bottom (POC site).</p>
        </>
      )}
    </div>
  );
}
