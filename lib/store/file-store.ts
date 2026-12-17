import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fromContract, isContractProject, toContract } from "../contract-adapter";
import type { Project } from "../types";
import { OPEN_PROJECT, type ProjectEntry, type ProjectStore, projectSlug, type StoredProject, VersionConflict } from "./project-store";

/**
 * Projects as files under data/:
 * - the open project (id "current") is data/project.json, what the site shows;
 * - every other one is data/projects/<id>/project.json (a folder, room for
 *   its assets later) or, as before, data/projects/<id>.json; both are read
 *   and saved where they are, new ones get a folder.
 * A file is in the editor's format or the project contract's (a POC project):
 * the editor always gets its own format, and a contract file is saved back
 * through the adapter, keeping everything the editor doesn't edit and the
 * file's own indentation.
 * A version is the hash of the file's bytes, so any change counts, also one
 * made by hand or by a script. Writes go to a temp file and are renamed into
 * place, so a reader never sees half a file.
 * The fs calls are `turbopackIgnore`d: the paths aren't static, so the build
 * would otherwise ship the whole repo with the routes; the files they need are
 * listed in next.config.ts `outputFileTracingIncludes` instead.
 */
export class FileStore implements ProjectStore {
  constructor(
    private readonly openFile = path.join(process.cwd(), "data", "project.json"),
    private readonly dir = path.join(process.cwd(), "data", "projects"),
  ) {}

  /** One save at a time per file: the version check and the write can't interleave. */
  private queue = new Map<string, Promise<unknown>>();
  private serial<T>(file: string, run: () => Promise<T>): Promise<T> {
    const next = (this.queue.get(file) ?? Promise.resolve()).then(run, run);
    this.queue.set(file, next.catch(() => undefined));
    return next;
  }

  private async fileOf(id: string): Promise<string | null> {
    if (id === OPEN_PROJECT) return this.openFile;
    const name = projectSlug(id);
    if (name !== id) return null; // ids are slugs: nothing outside data/projects
    for (const file of [path.join(this.dir, name, "project.json"), path.join(this.dir, `${name}.json`)])
      if (await stat(/*turbopackIgnore: true*/ file).then((s) => s.isFile(), () => false)) return file;
    return null;
  }

  private static version(bytes: string) {
    return createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  }

  /** The file's text and parsed JSON, or null if it doesn't exist. */
  private static async read(file: string) {
    const text = await readFile(/*turbopackIgnore: true*/ file, "utf8").catch(() => null);
    return text === null ? null : { text, json: JSON.parse(text) as unknown };
  }

  private static async write(file: string, doc: unknown, indent: string | number = 2) {
    const text = JSON.stringify(doc, null, indent) + "\n";
    await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.tmp`;
    await writeFile(/*turbopackIgnore: true*/ temp, text, "utf8");
    await rename(/*turbopackIgnore: true*/ temp, file);
    return FileStore.version(text);
  }

  async list(): Promise<ProjectEntry[]> {
    const items = await readdir(/*turbopackIgnore: true*/ this.dir, { withFileTypes: true }).catch(() => []);
    const ids = items.flatMap((d) => (d.isDirectory() ? [d.name] : d.name.endsWith(".json") ? [d.name.slice(0, -5)] : []));
    const entries = await Promise.all(
      [...new Set(ids)].map(async (name): Promise<ProjectEntry | null> => {
        const file = await this.fileOf(name);
        if (!file) return null;
        try {
          const json: unknown = JSON.parse(await readFile(/*turbopackIgnore: true*/ file, "utf8"));
          const title = isContractProject(json) ? json.name : (json as Project).title;
          const scenes = (json as { scenes?: unknown[] }).scenes?.length ?? 0;
          return { name, title: title || name, scenes, updated: (await stat(/*turbopackIgnore: true*/ file)).mtime.toISOString() };
        } catch {
          return null;
        }
      }),
    );
    return entries.filter((e): e is ProjectEntry => !!e).sort((a, b) => b.updated.localeCompare(a.updated));
  }

  /** The file as stored (either format), with its version. */
  async raw(id: string): Promise<{ json: unknown; version: string } | null> {
    const file = await this.fileOf(id);
    const stored = file && (await FileStore.read(file));
    return stored ? { json: stored.json, version: FileStore.version(stored.text) } : null;
  }

  async get(id: string): Promise<StoredProject | null> {
    const file = await this.fileOf(id);
    const stored = file && (await FileStore.read(file));
    if (!stored) return null;
    const version = FileStore.version(stored.text);
    return isContractProject(stored.json)
      ? { project: fromContract(stored.json), version, format: "contract" }
      : { project: stored.json as Project, version, format: "editor" };
  }

  async save(id: string, project: Project, base?: string): Promise<string> {
    const file = id === OPEN_PROJECT ? this.openFile : ((await this.fileOf(id)) ?? path.join(this.dir, projectSlug(id), "project.json"));
    return this.serial(file, async () => {
      const current = await FileStore.read(file);
      if (base !== undefined && current && FileStore.version(current.text) !== base) throw new VersionConflict(FileStore.version(current.text));
      if (current && isContractProject(current.json)) {
        const indent = /^\{\n([ \t]+)"/.exec(current.text)?.[1] ?? 2;
        return FileStore.write(file, toContract(project, current.json), indent);
      }
      return FileStore.write(file, project);
    });
  }

  /** An unused id made from `name`: "uae", then "uae-2"… */
  private async freeId(name: string) {
    const base = projectSlug(name);
    let id = base;
    for (let n = 2; id === OPEN_PROJECT || (await this.fileOf(id)); n++) id = `${base}-${n}`;
    return id;
  }

  async create(project: Project, name: string): Promise<string> {
    const id = await this.freeId(name);
    await FileStore.write(path.join(this.dir, id, "project.json"), project);
    return id;
  }

  async copy(from: string, to: string): Promise<string> {
    const source = await this.fileOf(from);
    if (!source) throw new Error(`No project "${from}"`);
    const text = await readFile(/*turbopackIgnore: true*/ source, "utf8");
    const id = to === OPEN_PROJECT ? OPEN_PROJECT : await this.freeId(to);
    const file = id === OPEN_PROJECT ? this.openFile : path.join(this.dir, id, "project.json");
    await this.serial(file, async () => {
      await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      await writeFile(/*turbopackIgnore: true*/ temp, text, "utf8");
      await rename(/*turbopackIgnore: true*/ temp, file);
    });
    return id;
  }

  async remove(id: string): Promise<void> {
    if (id === OPEN_PROJECT) throw new Error("The open project can't be removed");
    const file = await this.fileOf(id);
    if (!file) return;
    // A folder goes with its file (it only holds this project's own things).
    if (path.basename(file) === "project.json") await rm(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    else await rm(/*turbopackIgnore: true*/ file);
  }
}

/** The store the dev routes use. */
export const fileStore = new FileStore();
