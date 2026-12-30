import { gunzipSync } from "node:zlib";
import { isContractProject } from "@/lib/contract-adapter";
import { isPublishKey, publishId } from "@/lib/publish-id";
import { canPublish, mediaNames, removePublished, saveProject, uploadsToBlob } from "@/lib/store/published-store";
import { gate } from "@/lib/server/gate";

/**
 * "View on POC" (lib/publish.ts). Works hosted: it writes only the project the
 * caller has the key of (lib/publish-id.ts), to Vercel Blob.
 *
 * GET                         → { pocUrl?, ready, uploads: "blob" | "site" }
 * PUT ?check=1, X-Publish-Key → body: the project (contract format), gzipped (Vercel
 *                               takes 4.5 MB per request). → { id, missing }: with
 *                               check, the media it names that isn't stored yet.
 * DELETE, X-Publish-Key       → removes it and its media
 */
const MAX_JSON = 60 * 1024 * 1024;
const pocUrl = () => process.env.POC_URL?.replace(/\/$/, "");

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { refused } = await gate(request, { costly: true });
  if (refused) return refused;
  return Response.json({ pocUrl: pocUrl(), ready: canPublish(), uploads: uploadsToBlob() ? "blob" : "site" });
}

export async function PUT(request: Request) {
  const { refused } = await gate(request, { costly: true });
  if (refused) return refused;
  const key = request.headers.get("X-Publish-Key");
  if (!canPublish()) return Response.json({ error: "This site has no storage for it yet (Vercel → Storage → Blob)" }, { status: 501 });
  if (!isPublishKey(key)) return Response.json({ error: "Bad key" }, { status: 400 });
  const gz = Buffer.from(await request.arrayBuffer());
  let text: string;
  try {
    text = gunzipSync(gz, { maxOutputLength: MAX_JSON }).toString("utf8");
    if (!isContractProject(JSON.parse(text))) throw new Error();
  } catch {
    return Response.json({ error: "Not a project" }, { status: 400 });
  }
  const id = await publishId(key);
  try {
    await saveProject(id, gz);
    let missing: string[] = [];
    if (new URL(request.url).searchParams.has("check")) {
      const have = await mediaNames(id);
      missing = [...new Set([...text.matchAll(new RegExp(`/published/${id}/([a-z0-9._-]+)`, "g"))].map((m) => m[1]))].filter((n) => !have.has(n));
    }
    return Response.json({ id, missing });
  } catch (e) {
    console.error("[publish]", e);
    return Response.json({ error: "The storage refused it" }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  const { refused } = await gate(request, { costly: true });
  if (refused) return refused;
  const key = request.headers.get("X-Publish-Key");
  if (!canPublish() || !isPublishKey(key)) return Response.json({ error: "Bad key" }, { status: 400 });
  await removePublished(await publishId(key));
  return Response.json({ ok: true });
}
