import { isContractProject, toPreviewContract } from "@/lib/contract-adapter";
import { fileStore } from "@/lib/store/file-store";
import { etag, OPEN_PROJECT, projectSlug } from "@/lib/store/project-store";
import type { Project } from "@/lib/types";

/**
 * One stored project, read-only (also hosted, like `GET /api/projects?name=`).
 *
 * GET /api/projects/<id>                    → in the editor's format
 * GET /api/projects/<id>?format=contract    → in the project contract's format (the POC
 *                                              site's): a POC project as stored, an editor
 *                                              project converted for viewing (lib/contract-adapter.ts)
 * `<id>` is a name from GET /api/projects, or "current" for the open project.
 * The ETag is the file's version. The POC site's /preview/<id> reads this.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = id === OPEN_PROJECT ? OPEN_PROJECT : projectSlug(id);
  const stored = await fileStore.raw(key);
  if (!stored) return Response.json({ error: `No project "${id}"` }, { status: 404 });
  const headers = { ETag: etag(stored.version), "Cache-Control": "no-store" };
  if (new URL(request.url).searchParams.get("format") !== "contract") {
    const project = (await fileStore.get(key))?.project;
    return Response.json(project, { headers });
  }
  const json = isContractProject(stored.json) ? stored.json : toPreviewContract(stored.json as Project);
  return Response.json(json, { headers });
}
