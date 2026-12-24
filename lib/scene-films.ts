/** A scene's day and night clips, among its films (the POC site's strip of cards). Pure. */
import type { Scene } from "./types";

type Films = NonNullable<Scene["films"]>;
export type Film = Films[number];
export type Time = "day" | "night";

const START: Record<Time, Pick<Film, "id" | "label" | "icon">> = {
  day: { id: "day", label: "Day View" },
  night: { id: "night", label: "Night View", icon: "night" },
};

export const filmOf = (films: Films | undefined, time: Time) => films?.find((f) => f.id === time);

/** The films with one time's clip set, or removed (undefined). Day comes first, then the rest in order. */
export function withFilm(films: Films | undefined, time: Time, clip: Pick<Film, "video" | "poster"> | undefined): Films {
  const all = films ?? [];
  if (!clip) return all.filter((f) => f.id !== time);
  if (filmOf(all, time)) return all.map((f) => (f.id === time ? { ...f, ...clip } : f));
  const film = { ...START[time], ...clip };
  const at = time === "day" ? 0 : filmOf(all, "day") ? 1 : 0;
  return [...all.slice(0, at), film, ...all.slice(at)];
}
