import { isPreviewId, isPublishedFile, isPublishedId } from "@/lib/publish-id";
import { serveAsset } from "@/lib/server/asset-store";
import { previewFile } from "@/lib/server/team-publish";
import { canPublish, readMedia } from "@/lib/store/published-store";

/** A published project's file (lib/store/published-store.ts), or a preview link's, read by the POC site's /preview. A name is never reused, so it can be cached for good. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const missing = () => new Response("Not found", { status: 404 });
  const isPreview = isPreviewId(id);
  if (!isPublishedFile(name) || !(isPreview || (canPublish() && isPublishedId(id)))) return missing();
  let res: Response;
  if (isPreview) {
    // Straight from the project's uploads, so it ends with the link.
    const file = await previewFile(id, name);
    const found = file && (await serveAsset(file.path, { "Content-Type": file.type, "Accept-Ranges": "bytes" }, request.headers.get("Range")));
    if (!found) return missing();
    res = found;
  } else res = await readMedia(id, name, request.headers.get("Range"));
  if (res.ok) res.headers.set("Cache-Control", isPreview ? "private, max-age=300" : "public, max-age=31536000, immutable");
  res.headers.set("X-Content-Type-Options", "nosniff");
  // An SVG opened on its own could run scripts on this site.
  if (name.endsWith(".svg")) res.headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  return res;
}
