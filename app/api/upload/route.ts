import { readForm } from "@/lib/request-input";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { sniffMime } from "@/lib/file-inspect";
import { FILE_TYPES } from "@/lib/unit-files";
import { gate } from "@/lib/server/gate";

const UPLOAD_DIR = path.join(process.cwd(), "public", "scenes");
const ALLOWED = /\.(png|jpe?g|webp|avif|gif|svg|mp4|webm)$/i;

/** A client's file for units (plan, photo, cutsheet…): public/units/<project>/,
 *  named with its content's hash, so the same file is stored once and never
 *  replaces another. */
async function saveUnitFile(file: File, project: string) {
  const data = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(file.name).toLowerCase();
  if (!FILE_TYPES.test(file.name)) return Response.json({ error: "Unsupported file type" }, { status: 400 });
  // An image or PDF must be one, whatever it is called.
  const mime = sniffMime(data);
  if (ext === ".pdf" ? mime !== "application/pdf" : !/\.(mp4|webm|glb)$/.test(ext) && !(mime?.startsWith("image/") && mime !== "image/svg+xml"))
    return Response.json({ error: "Not a readable file of its type" }, { status: 400 });
  const base = path.basename(file.name, path.extname(file.name)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  const name = `${base}-${createHash("sha256").update(data).digest("hex").slice(0, 8)}${ext}`;
  const dir = path.join(process.cwd(), "public", "units", project);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), data);
  return Response.json({ src: `/units/${project}/${name}` });
}

/** Editor image (or scene video) upload: saves the file into public/scenes/ and returns its
 *  public URL. Dev only. An existing file with the same name is replaced.
 *  With `units` (the project's slug): a unit's file, see saveUnitFile. */
export async function POST(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Uploading is only available in `npm run dev`" }, { status: 403 });
  }
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  const units = form.get("units");
  if (typeof units === "string") return /^[a-z0-9-]+$/.test(units) ? saveUnitFile(file, units) : Response.json({ error: "Bad project name" }, { status: 400 });

  // Keep the name readable but safe: no directories, no odd characters.
  const name = path.basename(file.name).toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  if (!ALLOWED.test(name)) return Response.json({ error: "Unsupported file type" }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer());
  // A picture must be one: it replaces whatever had its name.
  if (/\.(png|jpe?g|webp|avif|gif)$/.test(name) && !sniffMime(data)?.startsWith("image/")) return Response.json({ error: "Not a readable image" }, { status: 400 });
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), data);
  return Response.json({ src: `/scenes/${name}` });
}
