"use client";

import Link from "next/link";
import { Select } from "@/components/molecules/select";
import { useState } from "react";
import { InteractiveMapClient } from "@/components/organisms/viewer/interactive-map.client";
import { useProject } from "@/lib/use-project";

/**
 * A CLIENT component page ("use client"). The data is fetched in the browser
 * from /api/project, and the page drives the map with its own state: the
 * dropdown picks the scene, and onSceneChange keeps the dropdown in sync when
 * the user clicks into a plot.
 */
export default function ClientExample() {
  const { project } = useProject(); // same request as the map's — fetched once
  const [sceneId, setSceneId] = useState<string>();
  const [visited, setVisited] = useState<string[]>([]);

  return (
    <main className="min-h-screen bg-surface p-6 text-ink md:p-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm text-ink-48">
            <Link href="/examples/server" className="underline">← Server version</Link>
          </p>
          <h1 className="text-2xl font-semibold">{project?.title ?? "Loading…"}</h1>
          <p className="text-ink-48">
            Rendered by a <b>client component</b> with <code>&lt;InteractiveMapClient&gt;</code> — the data loads in the
            browser. The dropdown below is ordinary React state controlling the map.
          </p>
        </header>

        <label className="flex items-center gap-2 text-sm">
          Scene
          <Select
            aria-label="Scene"
            className="!w-64"
            value={sceneId ?? project?.startScene ?? ""}
            options={project?.scenes.map((s) => ({ value: s.id, label: s.title })) ?? []}
            onChange={setSceneId}
          />
        </label>

        <InteractiveMapClient
          sceneId={sceneId}
          navigation="inline"
          onSceneChange={(id) => {
            setSceneId(id);
            setVisited((v) => [...v, id]);
          }}
          className="h-[70vh] min-h-105 overflow-hidden rounded-lg"
        />

        <p className="text-sm text-ink-48">Visited: {visited.length ? visited.join(" → ") : "—"}</p>
      </div>
    </main>
  );
}
