/**
 * Projects published from the hosted editor for the POC site ("View on POC").
 * Each has a random key, kept in the browser that made it; its public id is a
 * hash of the key, so a link shows a project but can't change it. Pure.
 */
export const PUBLISHED = "live-";
const ID = /^live-[0-9a-f]{24}$/;
const KEY = /^[0-9a-f-]{36}$/;
/** `<8 hex>-<file name>.<ext>`: a browser-stored file's own id (lib/browser-store.ts). */
const FILE = /^[a-z0-9][a-z0-9._-]{0,90}\.[a-z0-9]{2,5}$/;

export const isPublishedId = (id: string) => ID.test(id);
export const isPublishKey = (key: unknown): key is string => typeof key === "string" && KEY.test(key);
export const isPublishedFile = (name: string) => FILE.test(name) && !name.includes("..");

export async function publishId(key: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return PUBLISHED + [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}

/** A preview link's id: `pre-` and 32 random hex. Whoever has it sees the saved draft until it expires. */
export const isPreviewId = (id: string) => /^pre-[0-9a-f]{32}$/.test(id);
export const newPreviewId = () => "pre-" + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** A published project's address (`/api/projects/<slug>`): small letters, numbers and single hyphens. */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const isSlug = (s: string) => s.length <= 80 && SLUG.test(s) && !s.startsWith(PUBLISHED) && !s.startsWith("pre-") && s !== "current";

/** An address made from a title; "project" when nothing of it can be used. */
export function slugFrom(title: string): string {
  const slug = title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return isSlug(slug) ? slug : "project";
}

/** What visitors' browsers can be sent: the media a project can hold. */
export const PUBLISH_TYPES = ["image/*", "video/mp4", "video/webm", "audio/*", "application/pdf", "model/gltf-binary"];
export const publishable = (type: string) => PUBLISH_TYPES.some((t) => t === type || (t.endsWith("/*") && type.startsWith(t.slice(0, -1))));

/** `local:1a2b3c4d-photo.jpg` → `1a2b3c4d-photo.jpg`, with an extension if it had none. */
export function publishedName(local: string, type: string): string {
  const name = local.replace(/^local:/, "").replace(/\.{2,}/g, ".");
  return /\.[a-z0-9]{2,5}$/.test(name) ? name : `${name}.${type.split("/")[1]?.replace(/\+.*|[^a-z0-9]/g, "").slice(0, 5) || "bin"}`;
}

/** A copy of `value` with its strings changed. */
export function mapStrings<T>(value: T, fn: (s: string) => string): T {
  if (typeof value === "string") return fn(value) as T;
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)])) as T;
  return value;
}
