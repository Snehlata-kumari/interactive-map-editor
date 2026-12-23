"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/molecules/error-state";
import { EditorSkeleton } from "@/components/templates/editor-skeleton";
import { addSiteProjects, openedProject, setEditorStorage } from "@/lib/browser-store";
import type { ContractProject } from "@/contract/schema.ts";
import type { Project } from "@/lib/types";
import { Editor } from "./editor";

/** The site's projects: its open one (`starter`) and the waiting ones (data/projects/), read from the server. */
async function siteProjects(starter?: Project): Promise<{ project: Project; base?: ContractProject }[]> {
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

/** With the same project in the POC site's format, if it is stored so. */
async function withBase(project: Project, name: string) {
  if (!project.contract) return { project };
  const r = await fetch(`/api/projects/${encodeURIComponent(name)}?format=contract`);
  if (!r.ok) throw new Error(`Couldn't load project "${name}"`);
  return { project, base: (await r.json()) as ContractProject };
}

/**
 * The hosted editor (e.g. on Vercel, where the server can't write files):
 * the same editor, keeping projects and images in this browser
 * (lib/browser-store.ts) instead of data/ and public/.
 */
export function BrowserEditor({ initialSceneId, starter }: { initialSceneId?: string; starter?: Project }) {
  setEditorStorage("browser");
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    // Open (on a first visit: store) the open project, then the site's projects
    // join this browser's list once. If that fails the editor still opens; the
    // next visit tries again.
    openedProject(starter)
      .then((p) =>
        addSiteProjects(() => siteProjects(starter))
          .catch(() => undefined)
          .then((changed) => changed ?? p),
      )
      .then(
        (p) => {
          if (live) setProject(p);
        },
        (e: Error) => {
          if (live) setError(e.message || "Unknown error");
        },
      );
    return () => {
      live = false;
    };
  }, [starter, attempt]);

  const retry = useCallback(() => {
    setError("");
    setAttempt((n) => n + 1);
  }, []);

  if (error) {
    return (
      <div className="apple-ui fixed inset-0 flex items-center justify-center bg-canvas p-4">
        <ErrorState
          title="Can't open the editor"
          message={`${error}. Your projects are stored in this browser — private windows and blocked site data can prevent that.`}
          onRetry={retry}
        />
      </div>
    );
  }
  if (!project) return <EditorSkeleton />;
  return <Editor initialProject={project} initialSceneId={initialSceneId} />;
}
