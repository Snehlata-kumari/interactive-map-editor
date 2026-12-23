import { isPublishedFile, isPublishedId } from "@/lib/publish-id";
import { canPublish, readMedia } from "@/lib/store/published-store";

/** A published project's file (lib/store/published-store.ts), read by the POC site's /preview. A name is never reused, so it can be cached for good. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  if (!canPublish() || !isPublishedId(id) || !isPublishedFile(name)) return new Response("Not found", { status: 404 });
  const res = await readMedia(id, name, request.headers.get("Range"));
  if (res.ok) res.headers.set("Cache-Control", "public, max-age=31536000, immutable");
  res.headers.set("X-Content-Type-Options", "nosniff");
  // An SVG opened on its own could run scripts on this site.
  if (name.endsWith(".svg")) res.headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  return res;
}
