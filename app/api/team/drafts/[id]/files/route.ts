import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { assetType, extensionFor, MAX_ASSET_BYTES } from "@/lib/asset-types";
import type { DraftFile } from "@/lib/draft";
import { inspectDraftFile } from "@/lib/server/draft-upload";
import { readForm } from "@/lib/request-input";
import { canKeepAssets, peekUploaded, readUploaded, removeAssets, writeAsset } from "@/lib/server/asset-store";
import { gate } from "@/lib/server/gate";
import { newAssetPath, recordAsset } from "@/lib/server/team-assets";
import { findDraft, removeDraftFile } from "@/lib/server/team-drafts";
import { loadTemplate } from "@/lib/templates/registry";

type Context = { params: Promise<{ id: string }> };
const refuse = (error: string, status = 400) => Response.json({ error, code: status }, { status });

/**
 * Uploads for a server draft, checked as the local ones are.
 * POST form { file | path (already sent to Blob, ./upload) + name + type, asset, entity? | resource?, still?, frames? } → the DraftFile
 * DELETE ?src=<its address> → removes the file
 */
export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const draft = await findDraft(user!.id, id);
  if (!draft) return refuse("No such draft", 404);
  if (draft.made) return refuse("The project has already been made from this draft", 409);
  if (!canKeepAssets()) return refuse("No file storage is connected (Vercel → Storage → Blob)", 503);
  const template = await loadTemplate(draft.template.id);
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  const sentPath = String(form.get("path") ?? "");
  const key = String(form.get("asset") ?? "");
  const entity = form.get("entity") ? String(form.get("entity")) : undefined;
  const resource = form.get("resource") ? String(form.get("resource")) : undefined;
  const asset = template?.assets.find((a) => `${a.level}/${a.id}` === key);
  if (!asset || (!(file instanceof File) && !sentPath)) return refuse("A file and the asset it is for are needed");
  if (entity && !draft.entities.some((e) => e.id === entity && e.type === asset.level)) return refuse(`No ${asset.level} "${entity}" in this draft`);
  if (resource && !draft.resources?.some((r) => r.id === resource && r.kind === asset.kind && asset.use === "resource")) return refuse(`No shared ${asset.kind ?? "media"} "${resource}" in this draft`);
  if (sentPath && (!sentPath.startsWith(`assets/drafts/${id}/`) || sentPath.includes(".."))) return refuse("Bad file");

  const name = file instanceof File ? file.name : String(form.get("name") ?? "");
  const declared = file instanceof File ? file.type : String(form.get("type") ?? "");
  let data: Buffer;
  let bytes: number;
  if (file instanceof File) {
    if (file.size > MAX_ASSET_BYTES) return refuse("That file is too large", 413);
    data = Buffer.from(await file.arrayBuffer());
    bytes = data.length;
  } else {
    // A video is known by its first bytes; a picture is read whole, for its size.
    const sent = await peekUploaded(sentPath);
    if (!sent) return refuse("The upload didn't arrive");
    data = declared.startsWith("video/") ? Buffer.from(sent.start) : ((await readUploaded(sentPath)) ?? Buffer.alloc(0));
    bytes = sent.bytes;
  }
  const reject = async (error: string) => {
    if (sentPath) await removeAssets([sentPath]);
    return refuse(error);
  };
  const seen = await inspectDraftFile(asset, data, name, declared, bytes);
  if ("error" in seen) return reject(seen.error);
  const type = assetType(sentPath || name, data);
  if (!type) return reject("Not a readable file of its type");
  const path = sentPath || newAssetPath(`drafts/${id}`, extensionFor(type));
  if (!sentPath) await writeAsset(path, data, type);
  const src = await recordAsset({ draft: id }, { path, type, bytes }, user!.id);

  let first: DraftFile["still"];
  const still = form.get("still");
  if (still instanceof File && seen.mime.startsWith("video/")) {
    const picture = Buffer.from(await still.arrayBuffer());
    const size = await sharp(picture).metadata().catch(() => null);
    if (size?.format === "jpeg" && size.width && size.height) {
      const to = newAssetPath(`drafts/${id}`, "jpg");
      await writeAsset(to, picture, "image/jpeg");
      first = { src: await recordAsset({ draft: id }, { path: to, type: "image/jpeg", bytes: picture.length }, user!.id), width: size.width, height: size.height };
    }
  }
  const steps = Number(form.get("frames"));
  const frames = Number.isInteger(steps) && steps > 1 ? steps : undefined;
  const out: DraftFile = { id: `file-${randomBytes(4).toString("hex")}`, asset: key, entity, resource, src, name, mime: seen.mime, bytes, width: seen.width, height: seen.height, still: first, frames };
  return Response.json(out, { status: 201 });
}

export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  if (!(await findDraft(user!.id, id))) return refuse("No such draft", 404);
  await removeDraftFile(id, new URL(request.url).searchParams.get("src") ?? "");
  return Response.json({ ok: true });
}
