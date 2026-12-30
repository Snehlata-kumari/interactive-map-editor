/**
 * The browser's side of copying a whole project from elsewhere (this browser,
 * the site's own, a GIS import) into a new shared project on the server.
 */
import type { ContractProject } from "@/contract/schema.ts";
import { baseOf, LOCAL_PREFIX, readProject, setServerProject, storedBlob } from "./browser-store";
import { mapStrings } from "./publish-id";
import { answer, restoreToServer, saveToServer } from "./team-client";
import type { Project } from "./types";

export type Copied = { id: string; missing: string[] };

/** `images`: files the project names that aren't on this site. All or nothing:
 *  a failed copy leaves no half project behind. */
export async function copyToServer(project: Project, uploads: "site" | "blob", base?: ContractProject, images: Record<string, Blob> = {}): Promise<Copied> {
  const json = { "Content-Type": "application/json" };
  const res = await fetch("/api/team/projects", { method: "POST", headers: json, body: JSON.stringify({ title: project.title.slice(0, 200) }) });
  const { id } = await answer<{ id: string }>(res, "Creating");
  try {
    setServerProject({ id, uploads });
    const { project: moved, missing } = await restoreToServer({ ...project, base, images });
    const saved = await saveToServer(JSON.stringify(moved), "1");
    if (!("version" in saved)) throw new Error("error" in saved ? saved.error : "The new project was changed while copying");
    return { id, missing };
  } catch (e) {
    const url = `/api/team/projects/${id}`;
    await fetch(url, { method: "DELETE" }).catch(() => {});
    await fetch(`${url}?forever=1`, { method: "DELETE" }).catch(() => {});
    throw e;
  }
}

/** A project kept in this browser, with its files and template data. */
export async function copyBrowserProject(name: string, uploads: "site" | "blob"): Promise<Copied> {
  const project = await readProject(name);
  if (!project) throw new Error("That project is no longer in this browser");
  const base = await baseOf(project);
  const names = new Set<string>();
  mapStrings({ project, base }, (s) => (s.startsWith(LOCAL_PREFIX) && names.add(s), s));
  const images: Record<string, Blob> = {};
  for (const src of names) {
    const blob = await storedBlob(src);
    if (blob) images[src] = blob;
  }
  return copyToServer(project, uploads, base, images);
}
