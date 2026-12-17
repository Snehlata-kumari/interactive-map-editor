import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { TemplateManifest, validateTemplate, type ContractTemplate } from "./manifest";

const DIR = path.join(process.cwd(), "templates");

/**
 * The template registry: templates/<id>/template.json, valid ones only (a
 * manifest with errors is left out), sorted by name. `registered` = only
 * those offered for new projects (status "registered", or no status: a 1.0
 * manifest).
 */
export async function loadTemplates({ registered = false } = {}): Promise<ContractTemplate[]> {
  const entries = await fs.readdir(/*turbopackIgnore: true*/ DIR, { withFileTypes: true }).catch(() => []);
  const templates: ContractTemplate[] = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const json: unknown = await fs
      .readFile(/*turbopackIgnore: true*/ path.join(DIR, e.name, "template.json"), "utf8")
      .then(JSON.parse)
      .catch(() => undefined);
    if (json === undefined || validateTemplate(json).some((i) => i.severity === "error")) continue;
    const t = TemplateManifest.parse(json);
    if (t.id !== e.name || (registered && t.status === "draft")) continue;
    templates.push(t);
  }
  return templates.sort((a, b) => a.name.localeCompare(b.name));
}

/** One template by id, if it is in the registry. */
export async function loadTemplate(id: string, opts?: { registered?: boolean }): Promise<ContractTemplate | undefined> {
  return (await loadTemplates(opts)).find((t) => t.id === id);
}
