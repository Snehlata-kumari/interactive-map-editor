import { isContractProject, toPreviewContract } from "@/lib/contract-adapter";
import { isPublishedId } from "@/lib/publish-id";
import { canPublish, projectVersion, readProject } from "@/lib/store/published-store";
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
 * GET /api/projects/<id>?version            → { version } only, to see if it changed
 * `<id>` may also be a project published from the hosted editor (`live-…`,
 * lib/publish.ts), always in the contract's format; otherwise it
 * is a name from GET /api/projects, or "current" for the open project.
 * The ETag is the file's version. The POC site's /preview/<id> reads this.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const versionOnly = new URL(request.url).searchParams.has("version");
  if (isPublishedId(id)) {
    const missing = () => Response.json({ error: `No project "${id}"` }, { status: 404 });
    if (!canPublish()) return missing();
    if (versionOnly) {
      const version = await projectVersion(id);
      return version ? Response.json({ version }, { headers: { "Cache-Control": "no-store" } }) : missing();
    }
    const live = await readProject(id);
    if (!live) return missing();
    // Sent as stored, gzipped: Vercel limits an answer's size.
    return new Response(new Uint8Array(live.gz), { headers: { "Content-Type": "application/json", "Content-Encoding": "gzip", ETag: etag(live.version), "Cache-Control": "no-store, no-transform" } });
  }
  const key = id === OPEN_PROJECT ? OPEN_PROJECT : projectSlug(id);
  const stored = await fileStore.raw(key);
  if (!stored) return Response.json({ error: `No project "${id}"` }, { status: 404 });
  const headers = { ETag: etag(stored.version), "Cache-Control": "no-store" };
  if (versionOnly) return Response.json({ version: stored.version }, { headers });
  if (new URL(request.url).searchParams.get("format") !== "contract") {
    const project = (await fileStore.get(key))?.project;
    return Response.json(project, { headers });
  }
  const json = isContractProject(stored.json) ? stored.json : toPreviewContract(stored.json as Project);
  return Response.json(json, { headers });
}
