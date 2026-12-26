import type { Metadata } from "next";
import { requireUser } from "@/lib/server/gate";
import { BrowserEditor } from "@/components/templates/editor/browser-editor";
import { FilesEditor } from "@/components/templates/editor/files-editor";
import { getProject } from "@/lib/project";
import { fileStore } from "@/lib/store/file-store";
import { OPEN_PROJECT } from "@/lib/store/project-store";

export const metadata: Metadata = { title: "Editor" };

/** `npm run dev`: the editor saves straight into data/ and public/.
 *  Anywhere else (a deployed site has a read-only disk) — or with `?browser`
 *  in dev — it keeps everything in the visitor's browser instead. */
export default async function EditorPage({ searchParams }: { searchParams: Promise<{ scene?: string; browser?: string }> }) {
  await requireUser("/editor");
  const { scene, browser } = await searchParams;
  if (process.env.NODE_ENV === "development" && browser === undefined) {
    const stored = await fileStore.get(OPEN_PROJECT);
    if (stored) return <FilesEditor initialProject={stored.project} initialVersion={stored.version} initialSceneId={scene} />;
  }
  // First visit in this browser: start from the site's own project.
  return <BrowserEditor initialSceneId={scene} starter={await getProject()} />;
}
