/**
 * The browser's side of a server project (app/api/team): saving it, sending
 * its files, and backups that carry those files.
 */
import { extensionFor, extensionOf } from "./asset-types";
import { serverProject } from "./browser-store";
import { mapStrings } from "./publish-id";
import type { Project } from "./types";
import { DIRECT_BYTES } from "./upload";

const api = (id: string) => `/api/team/projects/${encodeURIComponent(id)}`;

export async function answer<T>(res: Response, what: string): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `${what} failed (${res.status})`);
  return data;
}

/** Saves the open project. `conflict`: someone else saved it since `version`. */
export async function saveToServer(json: string, version: string): Promise<{ version: string } | { conflict: true } | { error: string }> {
  const body = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  const res = await fetch(api(serverProject().id), { method: "PUT", headers: { "Content-Type": "application/gzip", "If-Match": `"${version}"` }, body });
  if (res.status === 412) return { conflict: true };
  const data = (await res.json().catch(() => ({}))) as { version?: string; error?: string };
  return res.ok && data.version ? { version: data.version } : { error: data.error ?? `server answered ${res.status}` };
}

/** Sends a file to the open project; returns the address it is read from. */
export async function uploadAsset(file: File): Promise<string> {
  const { id, uploads } = serverProject();
  const url = `${api(id)}/assets`;
  // Over Vercel's request limit: straight to Blob, then tell the project about it.
  if (uploads === "blob" && file.size > DIRECT_BYTES) {
    const { upload } = await import("@vercel/blob/client");
    const path = `assets/${id}/${crypto.randomUUID()}.${extensionOf(file.name)}`;
    await upload(path, file, { access: "private", handleUploadUrl: `${url}/upload`, contentType: file.type || undefined });
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
    return (await answer<{ src: string }>(res, "Upload")).src;
  }
  const body = new FormData();
  body.append("file", file);
  return (await answer<{ src: string }>(await fetch(url, { method: "POST", body }), "Upload")).src;
}

const ASSET = /^\/api\/assets\/([\w-]+)$/;
const stringsOf = (value: unknown, wanted: RegExp) => {
  const found = new Set<string>();
  mapStrings(value, (s) => (wanted.test(s) && found.add(s), s));
  return [...found];
};

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** A backup with the files inside, in the same form as the browser editor's. */
export async function serverBackup(project: Project): Promise<string> {
  const names = new Map<string, string>();
  const images: Record<string, string> = {};
  for (const src of stringsOf(project, ASSET)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`Couldn't read a file of this project (${res.status})`);
    const blob = await res.blob();
    const name = `local:${src.match(ASSET)![1]}.${extensionFor(blob.type)}`;
    names.set(src, name);
    images[name] = await toDataUrl(blob);
  }
  return JSON.stringify({ ...mapStrings(project, (s) => names.get(s) ?? s), images }, null, 2);
}

/** Sends a backup's files to the open project; returns it pointing at them. */
export async function restoreToServer(data: Project & { images?: Record<string, string> }): Promise<Project> {
  const { images = {}, ...project } = data;
  const sources = new Map<string, string>();
  for (const [name, dataUrl] of Object.entries(images)) {
    // Only data URLs: a backup must not make the browser fetch other addresses.
    if (!dataUrl.startsWith("data:")) continue;
    const blob = await (await fetch(dataUrl)).blob();
    const extension = extensionFor(blob.type) || extensionOf(name);
    const file = new File([blob], `${name.replace(/^local:/, "").replace(/\.[a-z0-9]+$/i, "")}.${extension}`, { type: blob.type });
    sources.set(name, await uploadAsset(file));
  }
  return mapStrings(project, (s) => sources.get(s) ?? s) as Project;
}
