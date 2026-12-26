"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { MapLoader } from "@/components/atoms/map-loader";
import { Spinner } from "@/components/atoms/spinner";
import { ExampleShots } from "@/components/molecules/example-shots";
import { FormInput } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { Select } from "@/components/molecules/select";
import { createDraft, draftPage } from "@/lib/draft-client";
import { NEW_PROJECT } from "@/lib/form-schemas";
import type { ProjectSummary } from "@/lib/server/team-projects";
import { answer } from "@/lib/team-client";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { BringInCard } from "./bring-in-card";
import { ProjectRow } from "./project-row";

const SECTIONS = [
  { title: "Yours", has: (p: ProjectSummary) => !p.deletedAt && p.access === "owner" },
  { title: "Shared with you", has: (p: ProjectSummary) => !p.deletedAt && (p.access === "editor" || p.access === "viewer") },
  { title: "Everyone else's (you're an admin)", has: (p: ProjectSummary) => !p.deletedAt && p.access === "admin" },
  { title: "Deleted (kept 30 days)", has: (p: ProjectSummary) => !!p.deletedAt },
];

/** The projects the signed-in person can open: new, open, delete, restore. */
export function ProjectsScreen({ templates, uploads, isAdmin }: { templates: ContractTemplate[]; uploads: "site" | "blob"; isAdmin: boolean }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>();
  const form = useForm({ mode: "onTouched", resolver: yupResolver(NEW_PROJECT), defaultValues: { title: "", template: "" } });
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

  const chosen = useWatch({ control: form.control, name: "template" });
  const handleCreate = form.handleSubmit(async ({ title, template }) => {
    setIsBusy(true);
    setError(undefined);
    try {
      const picked = templates.find((t) => t.id === template);
      // A template's form first; the project is made from it at the end.
      if (picked) return router.push(draftPage(await createDraft(picked, title)));
      const res = await fetch("/api/team/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
      router.push(`/editor/p/${(await answer<{ id: string }>(res, "Creating")).id}`);
    } catch (e) {
      setError((e as Error).message);
      setIsBusy(false);
    }
  });

  return (
    <div className="space-y-4 text-ink">
      <Card>
        <FormProvider {...form}>
        <form onSubmit={handleCreate} noValidate className="flex flex-wrap items-start gap-2">
          <div className="basis-full space-y-1 pb-2">
            <CardTitle>New project</CardTitle>
            <CardDescription>A map of your own. Only you can open it until you share it.</CardDescription>
          </div>
          <div className="min-w-48 flex-1">
            <FormInput label="Name" name="title" required maxLength={200} placeholder="e.g. Marina Residences" />
          </div>
          <div className="w-56 space-y-1">
            <span className="block text-xs font-medium">Template</span>
            <Controller
              control={form.control}
              name="template"
              render={({ field }) => (
                <Select
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  aria-label="Template for the new project"
                  className="h-8! w-full!"
                  options={[{ value: "", label: "Blank (no template)" }, ...templates.map((t) => ({ value: t.id, label: t.name }))]}
                />
              )}
            />
          </div>
          <Button type="submit" className="mt-4.5" disabled={isBusy}>
            {isBusy && <Spinner className="size-3.5" />}
          {isBusy ? "Creating…" : chosen ? "Continue" : "Create"}
          </Button>
        </form>
        </FormProvider>
      </Card>

      <BringInCard uploads={uploads} isAdmin={isAdmin} onDone={load} />
      {isAdmin && (
        <p className="text-right">
          <Link href="/projects/activity" className="font-medium text-muted-foreground hover:underline">
            All activity
          </Link>
        </p>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      {!projects && !error && <MapLoader label="Loading your projects…" />}
      {projects?.length === 0 && (
        <Card className="flex flex-col items-center gap-4">
          <p className="text-muted-foreground">No projects yet. Create one above, then add a picture like these.</p>
          <ExampleShots />
        </Card>
      )}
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
