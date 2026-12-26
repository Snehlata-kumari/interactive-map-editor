import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isPublishedFile, isPublishKey, PUBLISH_TYPES, publishable, publishId } from "@/lib/publish-id";
import { canPublish, mediaPath, saveMedia, uploadsToBlob } from "@/lib/store/published-store";
import { gate } from "@/lib/server/gate";

/**
 * A published project's images, videos and files.
 * POST: hands the browser a short-lived token to upload one file straight to
 *   Vercel Blob (`clientPayload` = the project's key, which its folder must match).
 * PUT ?name=, X-Publish-Key: dev only, the file itself.
 */
export async function POST(request: Request) {
  const { refused } = await gate(request, { costly: true });
  if (refused) return refused;
  if (!uploadsToBlob()) return Response.json({ error: "No Blob store is connected to this site" }, { status: 501 });
  try {
    const result = await handleUpload({
      body: (await request.json()) as HandleUploadBody,
      request,
      onBeforeGenerateToken: async (pathname, key) => {
        const name = pathname.split("/").at(-1) ?? "";
        if (!isPublishKey(key) || !isPublishedFile(name) || pathname !== mediaPath(await publishId(key), name)) throw new Error("Not a file of this project");
        return { allowedContentTypes: PUBLISH_TYPES, maximumSizeInBytes: 2 * 1024 ** 3, addRandomSuffix: false, allowOverwrite: true };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  const { refused } = await gate(request, { costly: true });
  if (refused) return refused;
  if (!canPublish() || uploadsToBlob()) return Response.json({ error: "Upload to the Blob store instead" }, { status: 403 });
  const key = request.headers.get("X-Publish-Key");
  const name = new URL(request.url).searchParams.get("name") ?? "";
  if (!isPublishKey(key) || !isPublishedFile(name) || !publishable(request.headers.get("Content-Type") ?? "")) return Response.json({ error: "Not a file of this project" }, { status: 400 });
  await saveMedia(await publishId(key), name, Buffer.from(await request.arrayBuffer()));
  return Response.json({ ok: true });
}
