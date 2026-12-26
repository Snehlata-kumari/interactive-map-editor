import { fillLooks } from "./scene-look";
import type { ContractProject } from "@/contract/schema.ts";
import type { Draft } from "./draft";
import type { Project } from "./types";

/**
 * Where the editor keeps its work:
 * - "files"   — `npm run dev`: data/project.json and public/scenes/ through
 *               the dev API routes (app/api/*).
 * - "browser" — the hosted editor (Vercel, read-only disk): everything stays
 *               in the visitor's own browser, in IndexedDB. Uploaded images
 *               are stored there too and referenced as `local:<id>` — use
 *               imageUrl() wherever an image is loaded.
 * - "server"  — a shared project (/editor/p/<id>, needs sign-in): the database
 *               and file storage through app/api/team (lib/team-client.ts).
 *
 * Drafts of new projects (lib/draft.ts, the New project form) are kept here
 * too, their uploads stored like images. A project made from a draft uses
 * the draft's stored files as they are, so a file is deleted only when no
 * project and no draft refers to it any more.
 *
 * Browser storage is per device and per browser and can be cleared by the
 * visitor, so the editor offers "Download backup" (images included).
 */
export type EditorStorage = "files" | "browser" | "server";

let mode: EditorStorage = "files";
export const setEditorStorage = (m: EditorStorage) => {
  mode = m;
};
export const editorStorage = () => mode;

/** The open server project, and where its large files go. */
let shared = { id: "", uploads: "site" as "site" | "blob" };
export const setServerProject = (p: typeof shared) => {
  mode = "server";
  shared = p;
};
export const serverProject = () => shared;

/** Where a page keeps its work, as /editor decides: files in `npm run dev`,
 *  the browser on a deployed site — or in dev with `?browser` (its value: `browserParam`). */
export const storageFor = (browserParam: string | undefined): EditorStorage =>
  process.env.NODE_ENV === "development" && browserParam === undefined ? "files" : "browser";

/** A link that keeps the dev `?browser` switch when `mode` is the browser. */
export const linkFor = (href: string, mode: EditorStorage) =>
  mode === "browser" && process.env.NODE_ENV === "development" ? `${href}${href.includes("?") ? "&" : "?"}browser` : href;

export const EMPTY_PROJECT: Project = { title: "New project", startScene: "", categories: [], scenes: [] };

// ---- IndexedDB ----------------------------------------------------------------

const DB = "interactive-map-editor";
type Store = "projects" | "images" | "meta" | "drafts";

let dbPromise: Promise<IDBDatabase> | null = null;
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    // Version 2 added "drafts"; opening creates whatever store is missing.
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      for (const s of ["projects", "images", "meta", "drafts"]) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("This browser can't store data (private window?)"));
  });
  return dbPromise;
}

async function tx<T>(store: Store, write: boolean, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, write ? "readwrite" : "readonly");
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error ?? new Error("Browser storage failed"));
    t.onabort = () => reject(t.error ?? new Error("Browser storage is full — download a backup and delete old projects"));
  });
}
const get = <T>(store: Store, key: string) => tx<T | undefined>(store, false, (s) => s.get(key) as IDBRequest<T | undefined>);
const put = (store: Store, key: string, value: unknown) => tx(store, true, (s) => s.put(value, key));
const del = (store: Store, key: string) => tx(store, true, (s) => s.delete(key));
const keys = (store: Store) => tx(store, false, (s) => s.getAllKeys()).then((k) => k.map(String));

// ---- Images -------------------------------------------------------------------

export const LOCAL_PREFIX = "local:";
const urls = new Map<string, string>();

/** A loadable URL for an image reference (`local:<id>` → its object URL). */
export function imageUrl(src: string): string {
  return src.startsWith(LOCAL_PREFIX) ? (urls.get(src) ?? "") : src;
}

/** Stores an uploaded image in the browser; returns its `local:` reference. */
export async function storeImage(file: Blob, name: string): Promise<string> {
  const safe = name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-60);
  const src = `${LOCAL_PREFIX}${crypto.randomUUID().slice(0, 8)}-${safe}`;
  // Copy the bytes: a picked File is only a pointer to the file on disk, and breaks
  // (ERR_UPLOAD_FILE_CHANGED) if that file is edited or replaced afterwards.
  const copy = new Blob([await file.arrayBuffer()], { type: file.type });
  await put("images", src, copy);
  urls.set(src, URL.createObjectURL(copy));
  return src;
}

/** Every browser-stored file a project or draft refers to, wherever it is:
 *  scene images and videos, and a template project's gallery, plans, brochure… */
function localRefs(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (value.startsWith(LOCAL_PREFIX)) out.add(value);
  } else if (Array.isArray(value)) value.forEach((v) => localRefs(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => localRefs(v, out));
  return out;
}
const imagesOf = (p: Project) => [...localRefs(p)];

/** Makes stored files loadable by imageUrl() (call before showing them). */
export async function loadLocal(srcs: Iterable<string>) {
  for (const src of srcs) {
    if (!src.startsWith(LOCAL_PREFIX) || urls.has(src)) continue;
    const blob = await get<Blob>("images", src);
    if (blob) urls.set(src, URL.createObjectURL(blob));
  }
}

/** Makes the project's stored images loadable (call before showing it). */
export const loadImages = (p: Project) => loadLocal(imagesOf(p));

/** A stored file itself. */
export const storedBlob = (src: string) => get<Blob>("images", src);

/** Deletes those stored files no project and no draft (but `exceptDraft`) refers to. */
async function dropUnused(srcs: Iterable<string>, exceptDraft?: string) {
  const used = new Set<string>();
  for (const k of await keys("projects")) localRefs((await get<{ project: Project }>("projects", k))?.project, used);
  for (const k of await keys("meta")) if (k.startsWith(BASE)) localRefs(await get("meta", k), used);
  for (const k of await keys("drafts")) if (k !== exceptDraft) localRefs(await get<Draft>("drafts", k), used);
  for (const src of srcs) {
    if (!src.startsWith(LOCAL_PREFIX) || used.has(src)) continue;
    await del("images", src);
    const url = urls.get(src);
    if (url) URL.revokeObjectURL(url);
    urls.delete(src);
  }
}

// ---- Projects -----------------------------------------------------------------

const slug = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";

// The full project a browser project came from (Project.baseId), never changed:
// what the editor shows is only part of it, the rest is needed to show it on the POC site.
const BASE = "base:";
async function storeBase(p: Project, base: ContractProject): Promise<Project> {
  const baseId = crypto.randomUUID().slice(0, 8);
  await put("meta", BASE + baseId, base);
  return { ...p, baseId };
}
export const baseOf = async (p: Project) => (p.baseId ? get<ContractProject>("meta", BASE + p.baseId) : undefined);

export interface StoredProjectEntry {
  name: string;
  title: string;
  scenes: number;
  updated: string;
}

/** The open project (the one /editor shows); before anything is saved in this
 *  browser, `starter` (the deployed data/project.json) or an empty one. */
export async function openedProject(starter?: Project): Promise<Project> {
  const name = await get<string>("meta", "current");
  // First visit: store the site's project, so opening another one can't lose it
  if (!name && starter?.scenes.length) await saveProject(starter);
  const p = (name && (await get<{ project: Project }>("projects", name))?.project) || starter || EMPTY_PROJECT;
  await loadImages(p);
  return fillLooks(p, await baseOf(p));
}

/** A name no stored project has yet, from the title. */
async function freeName(title: string) {
  const taken = new Set(await keys("projects"));
  let n = slug(title);
  for (let i = 2; taken.has(n); i++) n = `${slug(title)}-${i}`;
  return n;
}

async function currentName(p: Project) {
  const name = await get<string>("meta", "current");
  if (name) return name;
  const n = await freeName(p.title);
  await put("meta", "current", n);
  return n;
}

export async function saveProject(p: Project) {
  await put("projects", await currentName(p), { project: p, updated: new Date().toISOString() });
}

/** Stores another project (e.g. imported) without opening it; returns its name for openProject().
 *  `base`: the same project in the POC site's format, if it has one. */
export async function addProject(given: Project, base?: ContractProject): Promise<string> {
  const p = base ? await storeBase(given, base) : given;
  const name = await freeName(p.title);
  await put("projects", name, { project: p, updated: new Date().toISOString() });
  return name;
}

/** One title can be both a simple project and one in the POC site's format: two projects. */
const sameProject = (p: Project) => `${p.title}${p.contract ? " (POC)" : ""}`;

/** Once per browser: adds the site's projects (data/project.json and
 *  data/projects/, from `load`) to this browser's list, skipping those it
 *  already has (by title and format). Not marked done if loading fails, so the next visit tries
 *  again. (Round 2 brought back the site's open project, which round 1 left
 *  out and switching projects could lose. Round 3 gives the ones already here
 *  their `base`, and adds none to a browser that had round 2: they may have
 *  been deleted on purpose.) Returns the open project if it changed. */
export async function addSiteProjects(load: () => Promise<{ project: Project; base?: ContractProject }[]>): Promise<Project | undefined> {
  const round = await get<number>("meta", "siteProjectsAdded");
  if (round === 3) return;
  const site = await load();
  const have = new Set<string>();
  const current = await get<string>("meta", "current");
  let opened: Project | undefined;
  for (const k of await keys("projects")) {
    const rec = await get<{ project: Project; updated: string }>("projects", k);
    if (!rec) continue;
    have.add(sameProject(rec.project));
    const base = rec.project.contract && !rec.project.baseId && site.find((s) => s.base && s.project.title === rec.project.title)?.base;
    if (!base) continue;
    const project = await storeBase(rec.project, base);
    await put("projects", k, { ...rec, project });
    if (k === current) opened = project;
  }
  if (round !== 2) for (const s of site) if (s.project.scenes.length && !have.has(sameProject(s.project))) await addProject(s.project, s.base);
  await put("meta", "siteProjectsAdded", 3);
  return opened && fillLooks(opened, await baseOf(opened));
}

/** One stored project, without opening it. */
export const readProject = async (name: string) => (await get<{ project: Project }>("projects", name))?.project;

/** Every project in this browser, the open one too. */
export async function allProjects(): Promise<StoredProjectEntry[]> {
  const out: StoredProjectEntry[] = [];
  for (const name of await keys("projects")) {
    const rec = await get<{ project: Project; updated: string }>("projects", name);
    if (rec) out.push({ name, title: rec.project.title, scenes: rec.project.scenes.length, updated: rec.updated });
  }
  return out.sort((a, b) => b.updated.localeCompare(a.updated));
}

/** Every project in this browser except the open one. */
export async function listProjects(): Promise<StoredProjectEntry[]> {
  const current = await get<string>("meta", "current");
  return (await allProjects()).filter((p) => p.name !== current);
}

/** Starts an empty project (the open one stays in the list). */
export async function newProject(title: string) {
  const fresh: Project = { ...EMPTY_PROJECT, title: title.trim() || "New project" };
  await del("meta", "current");
  await saveProject(fresh);
}

export async function openProject(name: string) {
  if (!(await get("projects", name))) throw new Error(`No project "${name}" in this browser`);
  await put("meta", "current", name);
}

/** Deletes a project and the images only it used (not those a draft still has). */
export async function deleteProject(name: string) {
  const rec = await get<{ project: Project }>("projects", name);
  const base = rec && (await baseOf(rec.project));
  const published = await get<{ key: string }>("meta", PUBLISH + name);
  await del("projects", name);
  await del("meta", PUBLISH + name);
  // Its page on the POC site goes too (best effort: it may be offline).
  if (published) await fetch("/api/publish", { method: "DELETE", headers: { "X-Publish-Key": published.key } }).catch(() => {});
  if (!rec) return;
  if (base) {
    const users = await Promise.all((await keys("projects")).map((k) => get<{ project: Project }>("projects", k)));
    if (!users.some((u) => u?.project.baseId === rec.project.baseId)) await del("meta", BASE + rec.project.baseId);
  }
  await dropUnused(localRefs(base, localRefs(rec.project)));
}

// ---- On the POC site (lib/publish.ts) --------------------------------------------

const PUBLISH = "publish:";
/** The key of a project's page on the POC site, and the files sent there. */
export interface PublishRecord {
  name: string;
  key: string;
  files: Set<string>;
}
/** The open project's record, a new one if it was never published. */
export async function publishRecord(p: Project): Promise<PublishRecord> {
  const name = await currentName(p);
  return (await get<PublishRecord>("meta", PUBLISH + name)) ?? { name, key: crypto.randomUUID(), files: new Set() };
}
export const savePublishRecord = (rec: PublishRecord) => put("meta", PUBLISH + rec.name, rec);
/** Is the open project on the POC site, so that saves go there too? */
export async function isPublished(): Promise<boolean> {
  const name = await get<string>("meta", "current");
  return !!name && !!(await get("meta", PUBLISH + name));
}

// ---- Drafts of new projects (lib/draft.ts) ---------------------------------------

export class DraftConflict extends Error {
  constructor() {
    super("This draft was saved in another tab since you opened it. Reload to get that version.");
  }
}

export const getDraft = (id: string) => get<Draft>("drafts", id);

/** Every draft, newest first. */
export async function listDrafts(): Promise<Draft[]> {
  const out: Draft[] = [];
  for (const k of await keys("drafts")) {
    const d = await get<Draft>("drafts", k);
    if (d) out.push(d);
  }
  return out.sort((a, b) => b.updated.localeCompare(a.updated));
}

/** Saves a draft; `base` = the `updated` it was loaded with (none: a new one).
 *  A save from an older copy (another tab) is refused. Returns the new version. */
export async function saveDraft(draft: Draft, base?: string): Promise<string> {
  const current = await getDraft(draft.id);
  if (current && base !== undefined && current.updated !== base) throw new DraftConflict();
  const updated = new Date(Math.max(Date.now(), current ? Date.parse(current.updated) + 1 : 0)).toISOString();
  await put("drafts", draft.id, { ...draft, updated });
  return updated;
}

/** Deletes a draft and the uploads only it used (a project made from it keeps its own). */
export async function deleteDraft(id: string) {
  const d = await getDraft(id);
  await del("drafts", id);
  if (d) await dropUnused(localRefs(d));
}

/** An upload the draft no longer has: deleted unless a project or another draft uses it. */
export const dropDraftFile = (draftId: string, src: string) => dropUnused([src], draftId);

// ---- Backup: the project with its images inside -------------------------------

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** The project as one JSON file, its browser-stored images embedded as data URLs (`images`). */
export async function backupJson(p: Project): Promise<string> {
  const images: Record<string, string> = {};
  const base = await baseOf(p);
  for (const src of localRefs(base, localRefs(p))) {
    const blob = await get<Blob>("images", src);
    if (blob) images[src] = await toDataUrl(blob);
  }
  return JSON.stringify({ ...p, baseId: undefined, base, images }, null, 2);
}

/** Reads a backup's embedded images (and its `base`) back into browser storage; returns the project without them. */
export async function restoreImages(data: Project & { images?: Record<string, string>; base?: ContractProject }): Promise<Project> {
  const { images, base, ...project } = data;
  for (const [src, dataUrl] of Object.entries(images ?? {})) {
    if (!src.startsWith(LOCAL_PREFIX)) continue;
    const blob = await (await fetch(dataUrl)).blob();
    await put("images", src, blob);
    urls.set(src, URL.createObjectURL(blob));
  }
  return base && mode === "browser" ? storeBase(project, base) : project;
}
