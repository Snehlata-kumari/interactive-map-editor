import { validateProject } from "@/contract/validate.ts";
import { extensionOf } from "./asset-types";
import { addProject, deleteDraft, dropDraftFile, editorStorage, getDraft, linkFor, newProject, openProject, saveDraft, serverProject, storeImage } from "./browser-store";
import { fromContract } from "./contract-adapter";
import { checkDraft, emptyDraft, fileIssue, type Draft, type DraftFile } from "./draft";
import { inspectFile } from "./file-inspect";
import { buildProject } from "./project-init";
import { readStill } from "./scene-image";
import { readSheetInBrowser } from "./sheet-browser";
import type { Sheet } from "./sheet-parse";
import { isViewUse, type ContractTemplate } from "./templates/manifest";
import { DIRECT_BYTES } from "./upload";

/**
 * Where the New project form keeps its drafts, as the editor keeps projects
 * (lib/browser-store.ts `editorStorage()`):
 * - "files"   — `npm run dev`: data/drafts/ and public/drafts/ through the
 *               dev-only API (app/api/drafts), the project made into data/projects/.
 * - "browser" — the hosted editor: drafts and their uploads in this browser
 *               (IndexedDB); the project is made here too (the same
 *               buildProject and contract check as the server) and joins this
 *               browser's project list.
 * - "server"  — New project on /projects (signed in): drafts and uploads in the
 *               database and file storage (app/api/team/drafts, the same shapes
 *               as the local API); the project made is a server project.
 * The form calls only these, never the API or the store directly.
 */
const inBrowser = () => editorStorage() === "browser";
const onServer = () => editorStorage() === "server";
const api = () => (onServer() ? "/api/team/drafts" : "/api/drafts");

const json = async <T>(res: Response, what: string): Promise<T> => {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; errors?: string[] };
  if (!res.ok) throw new Error((data.errors ?? [data.error ?? `${what} failed (${res.status})`]).join("\n"));
  return data;
};

/** A link to another New project page, keeping the dev `?browser` switch (as /editor?browser). */
export const draftHref = (href: string) => linkFor(href, editorStorage());

/** The page of one draft. */
export const draftPage = (id: string) => (onServer() ? `/projects/drafts/${id}` : draftHref(`/editor/drafts/${id}`));

/** Makes an empty draft on a template (name: the project's name field); returns its id. */
export async function createDraft(t: ContractTemplate, name?: string): Promise<string> {
  if (!inBrowser()) {
    const res = await fetch(api(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template: t.id, name }) });
    return (await json<{ id: string }>(res, "Starting")).id;
  }
  const draft = emptyDraft(t, `draft-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`);
  const nameField = t.project?.find((f) => f.target === "name");
  if (nameField && name?.trim()) draft.values[nameField.id] = name.trim();
  await saveDraft(draft);
  return draft.id;
}

/** Saves the draft based on version `base`; returns the new version. Refused if it changed since (another tab). */
export async function saveDraftAt(draft: Draft, base: string): Promise<string> {
  if (inBrowser()) return saveDraft(draft, base);
  const res = await fetch(`${api()}/${draft.id}`, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": `"${base}"` }, body: JSON.stringify(draft) });
  return (await json<{ updated: string }>(res, "Saving")).updated;
}

/** Deletes a draft and its uploads. */
export async function removeDraft(id: string) {
  if (inBrowser()) return deleteDraft(id);
  await json(await fetch(`${api()}/${id}`, { method: "DELETE" }), "Deleting");
}

/** Checks a file against the asset's format and keeps it for the draft. */
export async function uploadDraftFile(draftId: string, asset: ContractTemplate["assets"][number], file: File, where: { entity?: string; resource?: string }): Promise<DraftFile> {
  const key = `${asset.level}/${asset.id}`;
  // A video that becomes a scene (or a card of one) comes with its first frame. One this browser can't play goes without.
  const shows = file.type.startsWith("video/") && (asset.use === "scene-video" || asset.use === "orbit-video" || isViewUse(asset.use));
  const read = shows ? await readStill(file, asset.use === "orbit-video").catch(() => undefined) : undefined;
  if (!inBrowser()) {
    const body = new FormData();
    // Over Vercel's request limit, a server draft's file goes straight to Blob first.
    if (onServer() && serverProject().uploads === "blob" && file.size > DIRECT_BYTES) {
      const { upload } = await import("@vercel/blob/client");
      const path = `assets/drafts/${draftId}/${crypto.randomUUID()}.${extensionOf(file.name)}`;
      await upload(path, file, { access: "private", handleUploadUrl: `${api()}/${draftId}/files/upload`, contentType: file.type || undefined });
      body.append("path", path);
      body.append("name", file.name);
      body.append("type", file.type);
    } else body.append("file", file);
    body.append("asset", key);
    if (where.entity) body.append("entity", where.entity);
    if (where.resource) body.append("resource", where.resource);
    if (read) body.append("still", read.still);
    if (read?.frames) body.append("frames", String(read.frames));
    return json<DraftFile>(await fetch(`${api()}/${draftId}/files`, { method: "POST", body }), "Upload");
  }
  const seen = await inspectFile(file);
  if (seen.problem) throw new Error(seen.problem);
  const problem = fileIssue(asset, { mime: seen.mime, bytes: file.size });
  if (problem) throw new Error(`${asset.label}: ${problem}`);
  const src = await storeImage(new Blob([file], { type: seen.mime }), file.name);
  const still = read && { src: await storeImage(read.still, read.still.name), width: read.width, height: read.height };
  return { id: `file-${crypto.randomUUID().slice(0, 8)}`, asset: key, ...where, src, name: file.name, mime: seen.mime, bytes: file.size, width: seen.width, height: seen.height, still, frames: read?.frames };
}

/** An upload the draft no longer has (and nothing else uses). */
export function dropFile(draftId: string, src: string) {
  if (inBrowser()) return dropDraftFile(draftId, src).catch(() => {});
  return fetch(`${api()}/${draftId}/files?src=${encodeURIComponent(src)}`, { method: "DELETE" }).then(
    () => {},
    () => {},
  );
}

/** Reads a client's spreadsheet (one sheet: `sheet`, else the first that is a table). */
export async function readDraftSheet(draftId: string, file: File, sheet?: string): Promise<Sheet> {
  // Read here on a server draft too: no request limit to fit under.
  if (inBrowser() || onServer()) {
    if (file.size > 10 * 1048576) throw new Error("That sheet is over 10 MB");
    const read = await readSheetInBrowser(file, sheet).catch((e: Error) => {
      throw new Error(`Couldn't read “${file.name}”: ${e.message}`);
    });
    if (!read.headers.length) throw new Error("The sheet is empty");
    return read;
  }
  const body = new FormData();
  body.append("file", file);
  if (sheet) body.append("sheet", sheet);
  return json<Sheet>(await fetch(`/api/drafts/${draftId}/sheet`, { method: "POST", body }), "Reading the sheet");
}

/** Makes the project from the saved draft; returns where it went, what's left to do, and the draft's new version. */
export async function makeFromDraft(t: ContractTemplate, draftId: string): Promise<{ slug: string; notes: string[]; updated: string }> {
  if (!inBrowser()) return json(await fetch(`${api()}/${draftId}/create`, { method: "POST" }), "Making the project");
  const d = await getDraft(draftId);
  if (!d) throw new Error("No such draft");
  if (d.made) throw new Error(`Already made as "${d.made.slug}"`);
  const problems = checkDraft(t, d);
  if (problems.length) throw new Error(problems.map((i) => i.message).join("\n"));
  // The files stay where the draft stored them (in this browser): the project refers to the same ones.
  const built = buildProject(t, d, (f) => f.src);
  if (built.errors.length) throw new Error(built.errors.join("\n"));
  const invalid = validateProject(built.project).filter((i) => i.severity === "error");
  if (invalid.length) throw new Error(invalid.map((i) => `${i.path}: ${i.message}`).join("\n"));
  const slug = await addProject(fromContract(built.project), built.project);
  const updated = await saveDraft({ ...d, made: { slug, at: new Date().toISOString() } }, d.updated);
  return { slug, notes: built.notes, updated };
}

/** Opens a project made from a draft in the editor (the open one is filed away, as when switching). */
export async function openMadeProject(slug: string) {
  if (inBrowser()) return openProject(slug);
  if (onServer()) return; // nothing to switch: its page opens it
  await json(await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", name: slug }) }), "Opening");
}

/** Starts an empty project with no template and opens it (the open one is kept). */
export async function newBlankProject(title: string) {
  if (inBrowser()) return newProject(title);
  await json(await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "new", title }) }), "Creating");
}

