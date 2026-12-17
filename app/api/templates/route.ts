import fs from "node:fs/promises";
import path from "node:path";
import { TemplateManifest, validateTemplate, type ContractTemplate } from "@/lib/templates/manifest";

const DIR = path.join(process.cwd(), "templates");

/**
 * GET /api/templates — the project templates (templates/<id>/template.json,
 * this repo's own; lib/templates/manifest.ts), valid ones only,
 * sorted by name. Read-only, also hosted. The editor's template panels read it.
 */
export async function GET() {
  const entries = await fs.readdir(/*turbopackIgnore: true*/ DIR, { withFileTypes: true }).catch(() => []);
  const templates: ContractTemplate[] = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const json: unknown = await fs
      .readFile(/*turbopackIgnore: true*/ path.join(DIR, e.name, "template.json"), "utf8")
      .then(JSON.parse)
      .catch(() => undefined);
    if (json === undefined || validateTemplate(json).some((i) => i.severity === "error")) continue;
    templates.push(TemplateManifest.parse(json));
  }
  templates.sort((a, b) => a.name.localeCompare(b.name));
  return Response.json(templates, { headers: { "Cache-Control": "no-store" } });
}
