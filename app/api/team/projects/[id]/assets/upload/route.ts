import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { ASSET_TYPES, MAX_ASSET_BYTES } from "@/lib/asset-types";
import { assetsOnBlob } from "@/lib/server/asset-store";
import { gate } from "@/lib/server/gate";
import { findProject } from "@/lib/server/team-projects";

/** A one-file token to send a large file straight to Blob, under this project only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "edit");
  if (found instanceof Response) return found;
  if (!assetsOnBlob()) return Response.json({ error: "No file storage is connected", code: 503 }, { status: 503 });
  try {
    const answer = await handleUpload({
      request,
      body: (await request.json()) as HandleUploadBody,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(`assets/${id}/`) || pathname.includes("..")) throw new Error("Bad file");
        return { allowedContentTypes: Object.values(ASSET_TYPES), maximumSizeInBytes: MAX_ASSET_BYTES, addRandomSuffix: false };
      },
    });
    return Response.json(answer);
  } catch (e) {
    return Response.json({ error: (e as Error).message, code: 400 }, { status: 400 });
  }
}
