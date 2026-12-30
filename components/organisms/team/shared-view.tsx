"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { ExampleShots } from "@/components/molecules/example-shots";
import { InteractiveMap } from "@/components/organisms/viewer/interactive-map";
import { serverBackup } from "@/lib/team-client";
import type { Project } from "@/lib/types";

/** `shown`: the project with its plot details on the shapes; `project`: as saved, for the download. */
export function SharedView({ id, project, shown, canEdit, sceneId }: { id: string; project: Project; shown: Project; canEdit: boolean; sceneId?: string }) {
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  const download = async () => {
    setIsBusy(true);
    setError(undefined);
    try {
      const url = URL.createObjectURL(new Blob([await serverBackup(project)], { type: "application/json" }));
      Object.assign(document.createElement("a"), { href: url, download: `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "project"}.json` }).click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <main className="apple-ui fixed inset-0 flex flex-col bg-surface text-ink">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/projects">
            <ArrowLeft aria-hidden /> <span className="max-sm:sr-only">Projects</span>
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-semibold">{project.title}</h1>
        {error && <span role="alert" className="truncate text-destructive">{error}</span>}
        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => void download()}>
          {isBusy ? "Preparing…" : "Download"}
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href={`/projects/${id}/share`}>People</Link>
        </Button>
        {canEdit && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${id}/publish`}>Publish</Link>
          </Button>
        )}
        {canEdit && (
          <Button asChild size="sm">
            <a href={`/editor/p/${id}`}>Edit</a>
          </Button>
        )}
      </header>
      <div className="min-h-0 flex-1">
        {shown.scenes.length ? (
          <InteractiveMap project={shown} sceneId={sceneId} navigation="inline" />
        ) : (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-6 px-6 text-center">
            <div className="space-y-1">
              <h2 className="text-md font-semibold">No scenes yet</h2>
              <p className="text-muted-foreground">{canEdit ? "Choose Edit, then add a picture of the place and trace its areas." : "The map appears here once someone who can edit adds a picture."}</p>
            </div>
            <ExampleShots />
          </div>
        )}
      </div>
    </main>
  );
}
