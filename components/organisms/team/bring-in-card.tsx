"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";
import { ImportFacilities } from "@/components/organisms/editor/import-facilities";
import { allProjects } from "@/lib/browser-store";
import { allSiteProjects } from "@/lib/site-projects";
import { copyBrowserProject, copyToServer, type Copied } from "@/lib/team-copy";

interface Found {
  key: string;
  title: string;
  where: string;
  copy: () => Promise<Copied>;
}

const scenes = (n: number) => `${n} scene${n === 1 ? "" : "s"}`;

async function find(uploads: "site" | "blob", isAdmin: boolean): Promise<Found[]> {
  const inBrowser = (await allProjects())
    .filter((p) => p.scenes)
    .map((p) => ({ key: `browser:${p.name}`, title: p.title, where: `this browser · ${scenes(p.scenes)}`, copy: () => copyBrowserProject(p.name, uploads) }));
  if (!isAdmin) return inBrowser;
  const onSite = (await allSiteProjects())
    .filter((s) => s.project.scenes.length)
    .map(({ project, base }, i) => ({ key: `site:${i}`, title: project.title, where: `came with this site · ${scenes(project.scenes.length)}`, copy: () => copyToServer(project, uploads, base) }));
  return [...inBrowser, ...onSite];
}

/** Earlier work (kept in this browser, or with the site) and GIS files → new shared projects. */
export function BringInCard({ uploads, isAdmin, onDone }: { uploads: "site" | "blob"; isAdmin: boolean; onDone: () => Promise<void> }) {
  const [found, setFound] = useState<Found[]>();
  const [busy, setBusy] = useState<string>();
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string }>();
  const [isImporting, setIsImporting] = useState(false);
  const router = useRouter();

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    setMessage(undefined);
    try {
      await work();
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(undefined);
    }
  };
  const look = () => run("look", async () => setFound(await find(uploads, isAdmin)));
  const bring = (p: Found) =>
    run(p.key, async () => {
      const { missing } = await p.copy();
      const lost = missing.length ? ` ${missing.length} file${missing.length === 1 ? " was" : "s were"} not found and left out.` : "";
      setMessage({ tone: "info", text: `Copied “${p.title}”.${lost}` });
      await onDone();
    });

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <CardTitle>Bring in earlier work</CardTitle>
        <CardDescription>
          Copies a project kept in this browser{isAdmin ? " or one that came with this site" : ""} into a shared project of yours. The original stays as it is.
        </CardDescription>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => void look()}>
          Find projects
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => setIsImporting(true)}>
          Import from GIS files
        </Button>
        {busy === "look" && <Spinner className="size-3.5 text-muted-foreground" />}
      </div>
      {found && !found.length && <p className="text-muted-foreground">No earlier projects with pictures here.</p>}
      {!!found?.length && (
        <ul className="divide-y divide-border border-t border-border">
          {found.map((p) => (
            <li key={p.key} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.title}</span>
                <span className="block text-muted-foreground">{p.where}</span>
              </span>
              {busy === p.key && <Spinner className="size-3.5 text-muted-foreground" />}
              <Button type="button" variant="outline" size="sm" disabled={!!busy} aria-label={`Copy ${p.title}`} onClick={() => void bring(p)}>
                Copy
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isImporting && (
        <ImportFacilities
          server={uploads}
          onClose={() => {
            setIsImporting(false);
            void onDone();
          }}
          onOpen={(id) => router.push(`/editor/p/${id}`)}
        />
      )}
    </Card>
  );
}
