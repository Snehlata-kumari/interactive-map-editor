"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { FormField } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import type { ProjectSummary } from "@/lib/server/team-projects";
import { answer } from "@/lib/team-client";
import { ProjectRow } from "./project-row";

const SECTIONS = [
  { title: "Yours", has: (p: ProjectSummary) => !p.deletedAt && p.access === "owner" },
  { title: "Shared with you", has: (p: ProjectSummary) => !p.deletedAt && (p.access === "editor" || p.access === "viewer") },
  { title: "Everyone else's (you're an admin)", has: (p: ProjectSummary) => !p.deletedAt && p.access === "admin" },
  { title: "Deleted (kept 30 days)", has: (p: ProjectSummary) => !!p.deletedAt },
];

/** The projects the signed-in person can open: new, open, delete, restore. */
export function ProjectsScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/team/projects");
      setProjects((await answer<{ projects: ProjectSummary[] }>(res, "Loading")).projects);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  const send = async (url: string, init: RequestInit) => {
    setError(undefined);
    try {
      await answer(await fetch(url, init), "That");
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/team/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
      router.push(`/editor/p/${(await answer<{ id: string }>(res, "Creating")).id}`);
    } catch (e) {
      setError((e as Error).message);
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-ink">
      <Card>
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-2">
          <CardTitle className="basis-full pb-1">New project</CardTitle>
          <div className="min-w-48 flex-1">
            <FormField label="Name" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Marina Residences" />
          </div>
          <Button type="submit" disabled={isBusy}>
            Create
          </Button>
          <p className="basis-full text-muted-foreground">
            To move work you made earlier: download it from <Link href="/editor" className="underline">the editor</Link>, create a project here, then open that file in it.
          </p>
        </form>
      </Card>

      {error && <Notice tone="error">{error}</Notice>}
      {!projects && !error && <Spinner className="size-4" />}
      {projects?.length === 0 && <p className="text-muted-foreground">No projects yet. Create your first one above.</p>}
      {projects &&
        SECTIONS.map(({ title: heading, has }) => {
          const rows = projects.filter(has);
          if (!rows.length) return null;
          return (
            <Card key={heading} className="py-3">
                <CardTitle className="border-b border-border pb-2">{heading}</CardTitle>
                <ul className="divide-y divide-border">
                  {rows.map((p) => (
                    <ProjectRow key={p.id} project={p} onSend={send} />
                  ))}
                </ul>
            </Card>
          );
        })}
    </div>
  );
}
