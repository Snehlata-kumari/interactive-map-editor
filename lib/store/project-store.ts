/**
 * Where projects are kept, behind one interface, so the editor doesn't care
 * whether it's files (dev, `FileStore`), the browser (hosted,
 * `lib/browser-store.ts`) or, later, a backend API.
 *
 * Every read returns a `version`: a token for that exact content. A save
 * names the version it started from and is refused (`VersionConflict`) if
 * the project has changed since: another tab saved, a script rewrote the
 * file, or the project was switched. The same idea as HTTP ETag / If-Match,
 * which is how the routes carry it (`app/api/project`, `app/api/projects`).
 */
import type { Project } from "../types";

export interface StoredProject {
  /** In the editor's format, whatever the file's format. */
  project: Project;
  version: string;
  /** How the file is stored: the editor's own format, or the project
   *  contract (a POC project; saved back through lib/contract-adapter.ts). */
  format: "editor" | "contract";
}

export interface ProjectEntry {
  name: string;
  title: string;
  scenes: number;
  /** ISO time of the last change. */
  updated: string;
}

/** A save based on an older version than the stored one. */
export class VersionConflict extends Error {
  constructor(readonly current: string) {
    super("The project has changed since it was opened");
  }
}

export interface ProjectStore {
  /** The stored projects other than the open one, newest first. */
  list(): Promise<ProjectEntry[]>;
  get(id: string): Promise<StoredProject | null>;
  /** Writes the project. With `base`, only if it is still the stored version;
   *  without, unconditionally (old clients, scripts). Returns the new version. */
  save(id: string, project: Project, base?: string): Promise<string>;
  /** Stores a new project under a free id made from `name`; returns the id. */
  create(project: Project, name: string): Promise<string>;
  /** Copies a stored project as it is (any format) to `to`: OPEN_PROJECT
   *  (replacing the open one), or a free id made from `to`. Returns the id. */
  copy(from: string, to: string): Promise<string>;
  remove(id: string): Promise<void>;
}

/** The id of the project the site shows and the editor opens. */
export const OPEN_PROJECT = "current";

/** "Al Metlaa Phase 2" → "al-metlaa-phase-2". */
export const projectSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "project";

/** ETag header value for a version, and back (weak or strong, quoted or not). */
export const etag = (version: string) => `"${version}"`;
export const fromEtag = (header: string | null) => header?.replace(/^W\//, "").replace(/^"|"$/g, "") || undefined;
