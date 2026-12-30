import "server-only";
/**
 * Where server projects' uploaded files are: a private Vercel Blob store when
 * there is one, else data/assets/ on a server with a writable disk.
 */
import { createReadStream } from "node:fs";
import { copyFile, mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { del, get, head } from "@vercel/blob";
import { uploadsToBlob } from "@/lib/store/published-store";

const ROOT = path.join(process.cwd(), "data");
const file = (assetPath: string) => path.join(ROOT, assetPath);

export const assetsOnBlob = uploadsToBlob;
/** Vercel's disk is read-only: there, files need Blob. */
export const canKeepAssets = () => assetsOnBlob() || !process.env.VERCEL;

export async function writeAsset(assetPath: string, data: Buffer, type: string) {
  if (assetsOnBlob()) {
    const { put } = await import("@vercel/blob");
    return void (await put(assetPath, data, { access: "private", addRandomSuffix: false, contentType: type }));
  }
  await mkdir(path.dirname(file(assetPath)), { recursive: true });
  await writeFile(file(assetPath), data);
}

export async function copyAsset(from: string, to: string, type: string) {
  if (assetsOnBlob()) {
    const data = await readUploaded(from);
    if (!data) throw new Error(`asset missing: ${from}`);
    return writeAsset(to, data, type);
  }
  await mkdir(path.dirname(file(to)), { recursive: true });
  await copyFile(file(from), file(to));
}

/** A file the browser sent straight to Blob: its size and first bytes; null if it isn't there. */
export async function peekUploaded(assetPath: string): Promise<{ bytes: number; start: Uint8Array } | null> {
  const info = await head(assetPath).catch(() => null);
  const blob = info && (await get(assetPath, { access: "private", useCache: false }));
  if (!info || blob?.statusCode !== 200) return null;
  const reader = blob.stream.getReader();
  const { value } = await reader.read();
  await reader.cancel();
  return { bytes: info.size, start: value ?? new Uint8Array() };
}

/** The whole of a file the browser sent straight to Blob; null if it isn't there. */
export async function readUploaded(assetPath: string): Promise<Buffer | null> {
  const blob = await get(assetPath, { access: "private", useCache: false });
  return blob?.statusCode === 200 ? Buffer.from(await new Response(blob.stream).arrayBuffer()) : null;
}

export async function removeAssets(paths: string[]) {
  if (!paths.length) return;
  if (assetsOnBlob()) return void (await del(paths));
  await Promise.all(paths.map((p) => rm(file(p), { force: true })));
}

/** The file, or the part a video player asks for (`Range: bytes=a-b`). */
export async function serveAsset(assetPath: string, headers: Record<string, string>, range: string | null): Promise<Response | null> {
  const wanted = range?.match(/^bytes=(\d*)-(\d*)$/);
  const slice = (size: number) => {
    if (!wanted || (!wanted[1] && !wanted[2])) return null;
    const from = wanted[1] ? Number(wanted[1]) : Math.max(0, size - Number(wanted[2]));
    const to = wanted[1] && wanted[2] ? Math.min(Number(wanted[2]), size - 1) : size - 1;
    return from <= to ? { from, to } : null;
  };
  const partial = (part: { from: number; to: number }, size: number, body: BodyInit) =>
    new Response(body, { status: 206, headers: { ...headers, "Content-Range": `bytes ${part.from}-${part.to}/${size}`, "Content-Length": String(part.to - part.from + 1) } });
  if (assetsOnBlob()) {
    const blob = await get(assetPath, { access: "private" });
    if (blob?.statusCode !== 200) return null;
    if (!wanted) return new Response(blob.stream, { headers });
    const data = await new Response(blob.stream).arrayBuffer();
    const part = slice(data.byteLength);
    return part ? partial(part, data.byteLength, data.slice(part.from, part.to + 1)) : new Response(data, { headers });
  }
  const info = await stat(file(assetPath)).catch(() => null);
  if (!info) return null;
  const part = slice(info.size);
  const stream = Readable.toWeb(createReadStream(file(assetPath), part ? { start: part.from, end: part.to } : {})) as ReadableStream;
  return part ? partial(part, info.size, stream) : new Response(stream, { headers: { ...headers, "Content-Length": String(info.size) } });
}
