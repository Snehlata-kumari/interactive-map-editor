import { readForm, readJson } from "@/lib/request-input";
import { UPLOADED_ASSET } from "@/lib/request-schemas";
import { assetType, extensionFor, extensionOf, MAX_ASSET_BYTES } from "@/lib/asset-types";
import { canKeepAssets, peekUploaded, removeAssets, writeAsset } from "@/lib/server/asset-store";
import { gate } from "@/lib/server/gate";
import { newAssetPath, recordAsset } from "@/lib/server/team-assets";
import { findProject } from "@/lib/server/team-projects";

type Context = { params: Promise<{ id: string }> };
const refuse = (error: string, status = 400) => Response.json({ error, code: status }, { status });

/**
 * Keeps a file for a project → { src }. Either the file itself (multipart
 * `file`), or { path } of one the browser already sent to Blob (assets/upload).
 */
export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "edit");
  if (found instanceof Response) return found;
  if (!canKeepAssets()) return refuse("No file storage is connected (Vercel → Storage → Blob)", 503);

  if (request.headers.get("content-type")?.startsWith("application/json")) {
    const asked = await readJson<{ path: string }>(request, UPLOADED_ASSET, "Bad file");
    if (asked instanceof Response) return asked;
    const { path } = asked;
    if (!path.startsWith(`assets/${id}/`) || path.includes("..")) return refuse("Bad file");
    const sent = await peekUploaded(path);
    if (!sent) return refuse("The upload didn't arrive");
    const type = assetType(path, sent.start);
    if (!type) {
      await removeAssets([path]);
      return refuse("Not a readable file of its type");
    }
    return Response.json({ src: await recordAsset(id, { path, type, bytes: sent.bytes }, user!.id) }, { status: 201 });
  }

  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  if (!(file instanceof File)) return refuse("No file");
  if (file.size > MAX_ASSET_BYTES) return refuse("That file is too large", 413);
  const data = Buffer.from(await file.arrayBuffer());
  const type = assetType(file.name, data);
  if (!type) return refuse(extensionOf(file.name) ? "Not a readable file of its type" : "Unsupported file type");
  const path = newAssetPath(id, extensionFor(type));
  await writeAsset(path, data, type);
  return Response.json({ src: await recordAsset(id, { path, type, bytes: data.length }, user!.id) }, { status: 201 });
}
