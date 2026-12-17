import "server-only";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { Draft } from "../draft";

/**
 * New projects being filled in (lib/draft.ts): data/drafts/<id>.json, their
 * uploads in public/drafts/<id>/. A draft's version is its `updated` time: a
 * save based on an older one is refused (a second tab can't undo the first).
 * Writes go to a temp file renamed into place. Dev only, like every write.
 */
export class DraftConflict extends Error {
  constructor(readonly current: string) {
    super("This draft was saved elsewhere since it was opened");
  }
}

const ID = /^[a-z0-9][a-z0-9-]{2,80}$/;

export class DraftStore {
  constructor(
    private readonly dir = path.join(process.cwd(), "data", "drafts"),
    readonly publicDir = path.join(process.cwd(), "public", "drafts"),
  ) {}

  private file(id: string) {
    if (!ID.test(id)) return null;
    return path.join(this.dir, `${id}.json`);
  }

  newId() {
    return `draft-${randomBytes(5).toString("hex")}`;
  }

  async get(id: string): Promise<Draft | null> {
    const file = this.file(id);
    if (!file) return null;
    return readFile(/*turbopackIgnore: true*/ file, "utf8")
      .then((t) => JSON.parse(t) as Draft)
      .catch(() => null);
  }

  async list(): Promise<Draft[]> {
    const names = await readdir(/*turbopackIgnore: true*/ this.dir).catch(() => [] as string[]);
    const drafts = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => this.get(n.slice(0, -5))));
    return drafts.filter((d): d is Draft => !!d).sort((a, b) => b.updated.localeCompare(a.updated));
  }

  /** Saves `draft`; `base` = the `updated` it was loaded with (none: a new draft). Returns the new version. */
  async save(draft: Draft, base?: string): Promise<string> {
    const file = this.file(draft.id);
    if (!file) throw new Error(`Bad draft id "${draft.id}"`);
    const current = await this.get(draft.id);
    if (current && base !== undefined && current.updated !== base) throw new DraftConflict(current.updated);
    const updated = new Date(Math.max(Date.now(), current ? Date.parse(current.updated) + 1 : 0)).toISOString();
    const out: Draft = { ...draft, updated };
    await mkdir(/*turbopackIgnore: true*/ this.dir, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(out, null, 1) + "\n");
    await rename(/*turbopackIgnore: true*/ tmp, file);
    return updated;
  }

  /** The draft and its uploads. */
  async remove(id: string): Promise<void> {
    const file = this.file(id);
    if (!file) return;
    await rm(/*turbopackIgnore: true*/ file, { force: true });
    await rm(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ this.publicDir, id), { recursive: true, force: true });
  }

  /** Where an upload for this draft goes: public/drafts/<id>/<folder>/<name>, and its URL. */
  uploadPath(id: string, folder: string, name: string) {
    if (!ID.test(id)) throw new Error("Bad draft id");
    const safe = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[.-]+/, "") || "file";
    const parts = [id, safe(folder), safe(path.basename(name))];
    return { file: path.join(/*turbopackIgnore: true*/ this.publicDir, ...parts), src: `/drafts/${parts.join("/")}` };
  }

  /** Removes one upload, given its URL (only inside this draft's folder). */
  async removeUpload(id: string, src: string) {
    if (!ID.test(id) || !src.startsWith(`/drafts/${id}/`) || src.includes("..")) return;
    await rm(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ this.publicDir, src.slice("/drafts/".length)), { force: true });
  }
}

export const draftStore = new DraftStore();
