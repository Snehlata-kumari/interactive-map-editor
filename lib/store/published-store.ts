/**
 * Where published projects live (lib/publish-id.ts): Vercel Blob on a deployed
 * site (a private store, read through this site), files under data/published/
 * in `npm run dev`. Per project: project.json.gz (the contract's format) and
 * media/. Server only.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { BlobNotFoundError, copy, del, get, head, list, put } from "@vercel/blob";

const DIR = path.join(process.cwd(), "data", "published");
const dev = process.env.NODE_ENV === "development";
const onBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN && !(dev && process.env.PUBLISH_TO !== "blob");

/** Can this site keep published projects? */
export const canPublish = () => dev || onBlob();
/** Do browsers upload media straight to Blob (vs. to this site, in dev)? */
export const uploadsToBlob = onBlob;

const project = (id: string) => `published/${id}/project.json.gz`;
export const mediaPath = (id: string, name: string) => `published/${id}/media/${name}`;
const file = (blobPath: string) => path.join(DIR, blobPath.replace(/^published\//, ""));
const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".pdf": "application/pdf", ".glb": "model/gltf-binary",
};

export async function saveProject(id: string, gz: Buffer): Promise<void> {
  if (onBlob()) return void (await put(project(id), gz, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/gzip", cacheControlMaxAge: 60 }));
  await mkdir(path.dirname(file(project(id))), { recursive: true });
  await writeFile(file(project(id)), gz);
}

/** The project's version, without reading it; null if there is none. */
export async function projectVersion(id: string): Promise<string | null> {
  try {
    if (onBlob()) return tag((await head(project(id))).etag);
    return tag(createHash("sha256").update(await readFile(file(project(id)))).digest("hex").slice(0, 16));
  } catch (e) {
    if (e instanceof BlobNotFoundError || (e as { code?: string }).code === "ENOENT") return null;
    throw e;
  }
}
const tag = (etag: string) => etag.replace(/^W\//, "").replace(/"/g, "");

/** The latest project, gzipped JSON. */
export async function readProject(id: string): Promise<{ gz: Buffer; version: string } | null> {
  if (onBlob()) {
    // Not from the CDN: a save must show at once.
    const blob = await get(project(id), { access: "private", useCache: false });
    if (blob?.statusCode !== 200) return null;
    return { gz: Buffer.from(await new Response(blob.stream).arrayBuffer()), version: tag(blob.blob.etag) };
  }
  const version = await projectVersion(id);
  return version ? { gz: await readFile(file(project(id))), version } : null;
}

/** Dev only: on a deployed site the browser uploads to Blob itself. */
export async function saveMedia(id: string, name: string, data: Buffer): Promise<void> {
  const to = file(mediaPath(id, name));
  await mkdir(path.dirname(to), { recursive: true });
  await writeFile(to, data);
}

/** A server project's stored file (`from`: its asset path), copied into the published folder. */
export async function copyMedia(from: string, id: string, name: string, type: string): Promise<void> {
  if (onBlob()) return void (await copy(from, mediaPath(id, name), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: type }));
  const to = file(mediaPath(id, name));
  await mkdir(path.dirname(to), { recursive: true });
  await cp(path.join(process.cwd(), "data", from), to);
}

export async function mediaNames(id: string): Promise<Set<string>> {
  if (!onBlob()) return new Set(await readdir(file(mediaPath(id, ""))).catch(() => []));
  const names = new Set<string>();
  for (let cursor: string | undefined; ; ) {
    const page = await list({ prefix: mediaPath(id, ""), limit: 1000, cursor });
    page.blobs.forEach((b) => names.add(b.pathname.slice(mediaPath(id, "").length)));
    if (!page.hasMore) return names;
    cursor = page.cursor;
  }
}

/** A media file, or the byte range of it that `range` asks for (videos). */
export async function readMedia(id: string, name: string, range: string | null): Promise<Response> {
  const type = TYPES[path.extname(name)] ?? "application/octet-stream";
  if (onBlob()) {
    const blob = await get(mediaPath(id, name), { access: "private", headers: range ? { Range: range } : undefined });
    if (blob?.statusCode !== 200) return new Response("Not found", { status: 404 });
    const headers = new Headers({ "Content-Type": type, "Accept-Ranges": "bytes" });
    for (const h of ["Content-Length", "Content-Range"]) if (blob.headers.get(h)) headers.set(h, blob.headers.get(h)!);
    return new Response(blob.stream, { status: headers.has("Content-Range") ? 206 : 200, headers });
  }
  const at = file(mediaPath(id, name));
  const size = (await stat(at).catch(() => null))?.size;
  if (size === undefined) return new Response("Not found", { status: 404 });
  const m = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  const [start, end] = m ? [Number(m[1]), Math.min(m[2] ? Number(m[2]) : size - 1, size - 1)] : [0, size - 1];
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  return new Response(Readable.toWeb(createReadStream(at, { start, end })) as ReadableStream, {
    status: m ? 206 : 200,
    headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1), ...(m && { "Content-Range": `bytes ${start}-${end}/${size}` }) },
  });
}

export async function removePublished(id: string): Promise<void> {
  if (!onBlob()) return rm(path.join(DIR, id), { recursive: true, force: true });
  const names = await mediaNames(id);
  await del([project(id), ...[...names].map((n) => mediaPath(id, n))]);
}
