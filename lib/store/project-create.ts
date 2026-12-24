import "server-only";
import { cp, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateProject } from "@/contract/validate.ts";
import { checkDraft, type Draft, type DraftFile } from "../draft";
import { buildProject } from "../project-init";
import { projectSlug } from "./project-store";
import type { ContractTemplate } from "../templates/manifest";

/**
 * Makes the project from a complete draft: its own folder of files
 * (public/projects/<slug>/, copied from the draft's uploads, same layout)
 * and its file (data/projects/<slug>/project.json, contract v1, checked by
 * the contract first). Never overwrites: a slug whose file or folder exists
 * gets -2, -3… The draft keeps its uploads until it is deleted.
 */
export type Made = { ok: true; slug: string; notes: string[] } | { ok: false; errors: string[] };

const exists = (p: string) => stat(/*turbopackIgnore: true*/ p).then(() => true, () => false);

export async function makeProject(t: ContractTemplate, d: Draft, root = process.cwd()): Promise<Made> {
  const problems = checkDraft(t, d);
  if (problems.length) return { ok: false, errors: problems.map((i) => i.message) };

  const dataDir = path.join(/*turbopackIgnore: true*/ root, "data", "projects");
  const publicDir = path.join(/*turbopackIgnore: true*/ root, "public", "projects");
  const nameField = [...(t.project ?? [])].find((f) => f.target === "name");
  const name = nameField ? String(d.values[nameField.id] ?? "") : "";
  const base = projectSlug(name) || "project";
  let slug = base;
  for (let n = 2; (await exists(path.join(/*turbopackIgnore: true*/ dataDir, slug))) || (await exists(path.join(/*turbopackIgnore: true*/ dataDir, `${slug}.json`))) || (await exists(path.join(/*turbopackIgnore: true*/ publicDir, slug))); n++) slug = `${base}-${n}`;

  // The draft's files, at the same place under the project's folder.
  const prefix = `/drafts/${d.id}/`;
  const fileSrc = (f: DraftFile) => (f.src.startsWith(prefix) ? `/projects/${slug}/${f.src.slice(prefix.length)}` : f.src);
  const built = buildProject(t, d, fileSrc);
  if (built.errors.length) return { ok: false, errors: built.errors };
  const invalid = validateProject(built.project).filter((i) => i.severity === "error");
  if (invalid.length) return { ok: false, errors: invalid.map((i) => `${i.path}: ${i.message}`) };

  const own = path.join(/*turbopackIgnore: true*/ publicDir, slug);
  try {
    for (const src of new Set(d.files.flatMap((f) => (f.still ? [f.src, f.still.src] : [f.src])).filter((s) => s.startsWith(prefix)))) {
      const rel = src.slice(prefix.length).split("/");
      if (rel.some((p) => p === ".." || !p)) throw new Error(`Bad file path ${src}`);
      await mkdir(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ own, ...rel.slice(0, -1)), { recursive: true });
      await cp(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ root, "public", "drafts", d.id, ...rel), path.join(/*turbopackIgnore: true*/ own, ...rel));
    }
    const file = path.join(/*turbopackIgnore: true*/ dataDir, slug, "project.json");
    await mkdir(/*turbopackIgnore: true*/ path.dirname(/*turbopackIgnore: true*/ file), { recursive: true });
    await writeFile(/*turbopackIgnore: true*/ `${file}.tmp`, JSON.stringify(built.project, null, 1) + "\n");
    await rename(/*turbopackIgnore: true*/ `${file}.tmp`, file);
  } catch (e) {
    // Nothing half-made is left behind (both folders were new).
    await rm(/*turbopackIgnore: true*/ own, { recursive: true, force: true });
    await rm(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dataDir, slug), { recursive: true, force: true });
    throw e;
  }
  return { ok: true, slug, notes: built.notes };
}
