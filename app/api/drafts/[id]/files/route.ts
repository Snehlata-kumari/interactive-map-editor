import { readForm } from "@/lib/request-input";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileIssue, type DraftFile } from "@/lib/draft";
import { draftStore } from "@/lib/store/draft-store";
import { loadTemplate } from "@/lib/templates/registry";
import { gate } from "@/lib/server/gate";

/**
 * Uploads for a draft (public/drafts/<id>/<asset>/<name>). Dev only.
 * POST form { file, asset: "<level>/<asset id>", entity? | resource?, still? (a video's first frame), frames? } → the DraftFile
 *   (refused if the template's rules for that asset aren't met: its
 *   format). The form adds it to the draft and saves.
 * DELETE ?src=<its URL> → removes the file (after the form dropped it).
 */
type Ctx = { params: Promise<{ id: string }> };
const IMAGE_MIME: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", heif: "image/avif", gif: "image/gif", svg: "image/svg+xml", tiff: "image/tiff" };
const devOnly = () =>
  process.env.NODE_ENV !== "development" ? Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 }) : null;

export async function POST(request: Request, { params }: Ctx) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  const { id } = await params;
  const draft = await draftStore.get(id);
  if (!draft) return Response.json({ error: "No such draft" }, { status: 404 });
  const template = await loadTemplate(draft.template.id);
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  const key = String(form.get("asset") ?? "");
  const entity = form.get("entity") ? String(form.get("entity")) : undefined;
  const resource = form.get("resource") ? String(form.get("resource")) : undefined;
  const asset = template?.assets.find((a) => `${a.level}/${a.id}` === key);
  if (!(file instanceof File) || !asset) return Response.json({ error: "A file and the asset it is for are needed" }, { status: 400 });
  if (entity && !draft.entities.some((e) => e.id === entity && e.type === asset.level))
    return Response.json({ error: `No ${asset.level} "${entity}" in this draft` }, { status: 400 });
  if (resource && !draft.resources?.some((r) => r.id === resource && r.kind === asset.kind && asset.use === "resource"))
    return Response.json({ error: `No shared ${asset.kind ?? "media"} "${resource}" in this draft` }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer());
  // The type is read from the bytes where we can (a browser's or curl's guess
  // can be empty or wrong); the declared one is kept only for videos and models.
  const meta = await sharp(data, { limitInputPixels: false }).metadata().catch(() => null);
  // HEIC (iPhone photos) is "heif" too, but browsers don't show it.
  const sniffed = meta?.format === "heif" && meta.compression !== "av1" ? "image/heic" : meta?.format ? IMAGE_MIME[meta.format] : data.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : undefined;
  const mime = sniffed ?? (file.type && !file.type.startsWith("image/") && file.type !== "application/pdf" ? file.type : "application/octet-stream");
  if (!sniffed && file.type.startsWith("image/")) return Response.json({ error: `“${file.name}” isn't a readable image` }, { status: 400 });
  const width = sniffed?.startsWith("image/") ? meta?.width : undefined;
  const height = sniffed?.startsWith("image/") ? meta?.height : undefined;
  const problem = fileIssue(asset, { mime, bytes: data.length });
  if (problem) return Response.json({ error: `${asset.label}: ${problem}` }, { status: 400 });

  const folder = resource ? `shared-${resource}` : entity ? `${asset.id}-${entity}` : asset.id;
  const { file: target, src } = draftStore.uploadPath(id, folder, file.name);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(target), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ target, data);
  let first: DraftFile["still"];
  const still = form.get("still");
  if (still instanceof File && mime.startsWith("video/")) {
    const picture = Buffer.from(await still.arrayBuffer());
    const size = await sharp(picture).metadata().catch(() => null);
    if (size?.format === "jpeg" && size.width && size.height) {
      const to = draftStore.uploadPath(id, folder, still.name);
      await writeFile(/*turbopackIgnore: true*/ to.file, picture);
      first = { src: to.src, width: size.width, height: size.height };
    }
  }
  const steps = Number(form.get("frames"));
  const frames = Number.isInteger(steps) && steps > 1 ? steps : undefined;
  const out: DraftFile = { id: `file-${randomBytes(4).toString("hex")}`, asset: key, entity, resource, src, name: file.name, mime, bytes: data.length, width, height, still: first, frames };
  return Response.json(out, { status: 201 });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  const src = new URL(request.url).searchParams.get("src") ?? "";
  await draftStore.removeUpload((await params).id, src);
  return Response.json({ ok: true });
}
