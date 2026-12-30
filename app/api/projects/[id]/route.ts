import { gunzipSync, gzipSync } from "node:zlib";
import { forVisitors, isContractProject, toPreviewContract } from "@/lib/contract-adapter";
import { isPreviewId, isPublishedId } from "@/lib/publish-id";
import { previewProject, publishedBySlug } from "@/lib/server/team-publish";
import { canPublish, projectVersion, readProject, uploadsToBlob } from "@/lib/store/published-store";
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
 * `<id>` is a name from GET /api/projects, "current" for the open project, or,
 * always in the contract's format: the address of a published server project
 * (its live version only), a preview link's id (`pre-…`, the saved draft), or a
 * project sent by "View on POC" (`live-…`, lib/publish.ts).
 * The ETag is the version. The POC site's /preview/<id> reads this.
 */

/** A server project's document. Gzipped on Vercel only (it limits an answer's size):
 *  `next dev` and `next start` drop the Content-Encoding header, so a reader couldn't tell. */
function document(found: { version: string; document: unknown }, versionOnly: boolean) {
  const headers = { "Cache-Control": "no-store, no-transform", ETag: etag(found.version) };
  if (versionOnly) return Response.json({ version: found.version }, { headers });
  if (!process.env.VERCEL) return Response.json(found.document, { headers });
  return new Response(new Uint8Array(gzipSync(JSON.stringify(found.document))), { headers: { ...headers, "Content-Type": "application/json", "Content-Encoding": "gzip" } });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const versionOnly = new URL(request.url).searchParams.has("version");
  const missing = () => Response.json({ error: `No project "${id}"` }, { status: 404 });
  if (isPublishedId(id)) {
    if (!canPublish()) return missing();
    if (versionOnly) {
      const version = await projectVersion(id);
      return version ? Response.json({ version }, { headers: { "Cache-Control": "no-store" } }) : missing();
    }
    const live = await readProject(id);
    if (!live) return missing();
    // Sent as stored, gzipped: Vercel limits an answer's size. Kept on this computer it goes
    // unpacked: `next dev` drops the Content-Encoding header, so the reader couldn't tell.
    const zipped = uploadsToBlob();
    return new Response(new Uint8Array(zipped ? live.gz : gunzipSync(live.gz)), { headers: { "Content-Type": "application/json", ...(zipped && { "Content-Encoding": "gzip" }), ETag: etag(live.version), "Cache-Control": "no-store, no-transform" } });
  }
  if (isPreviewId(id)) {
    const preview = await previewProject(id);
    return preview ? document(preview, versionOnly) : missing();
  }
  const key = id === OPEN_PROJECT ? OPEN_PROJECT : projectSlug(id);
  const stored = await fileStore.raw(key);
  if (!stored) {
    // No file of that name: a published server project's address, or nothing.
    const published = await publishedBySlug(id);
    return published ? document(published, versionOnly) : missing();
  }
  const headers = { ETag: etag(stored.version), "Cache-Control": "no-store" };
  if (versionOnly) return Response.json({ version: stored.version }, { headers });
  if (new URL(request.url).searchParams.get("format") !== "contract") {
    const project = (await fileStore.get(key))?.project;
    return Response.json(project, { headers });
  }
  const json = isContractProject(stored.json) ? forVisitors(stored.json) : toPreviewContract(stored.json as Project);
  return Response.json(json, { headers });
}
