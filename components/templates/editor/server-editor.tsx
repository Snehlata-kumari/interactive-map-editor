"use client";

import { setServerProject } from "@/lib/browser-store";
import type { Project } from "@/lib/types";
import { Editor } from "./editor";

/** A shared project (/editor/p/<id>): the same editor, saving to the server.
 *  `version`: the saved one it was loaded from; a save over a newer one is refused. */
export function ServerEditor({ id, uploads, project, version, sceneId }: { id: string; uploads: "site" | "blob"; project: Project; version: string; sceneId?: string }) {
  setServerProject({ id, uploads });
  return <Editor initialProject={project} initialVersion={version} initialSceneId={sceneId} />;
}
