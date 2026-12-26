/**
 * The projects that came with this site (data/project.json, data/projects/),
 * read by the browser: the hosted editor copies them into the browser, and an
 * admin copies them into shared projects.
 */
import type { ContractProject } from "@/contract/schema.ts";
import type { Project } from "./types";

export type SiteProject = { project: Project; base?: ContractProject };

/** With the same project in the POC site's format, if it is stored so. */
async function withBase(project: Project, name: string): Promise<SiteProject> {
  if (!project.contract) return { project };
  const r = await fetch(`/api/projects/${encodeURIComponent(name)}?format=contract`);
  if (!r.ok) throw new Error(`Couldn't load project "${name}"`);
  return { project, base: (await r.json()) as ContractProject };
}

/** The open one (`starter`) and the waiting ones. */
export async function siteProjects(starter?: Project): Promise<SiteProject[]> {
  const res = await fetch("/api/projects");
  if (!res.ok) throw new Error("Couldn't list the site's projects");
  const { projects } = (await res.json()) as { projects: { name: string }[] };
  const waiting = await Promise.all(
    projects.map(async ({ name }) => {
      const r = await fetch(`/api/projects?name=${encodeURIComponent(name)}`);
      if (!r.ok) throw new Error(`Couldn't load project "${name}"`);
      return withBase((await r.json()) as Project, name);
    }),
  );
  return starter ? [await withBase(starter, "current"), ...waiting] : waiting;
}

/** The same list including the open project, for pages that don't have it already. */
export async function allSiteProjects(): Promise<SiteProject[]> {
  const res = await fetch("/api/project");
  return siteProjects(res.ok ? ((await res.json()) as Project) : undefined);
}
