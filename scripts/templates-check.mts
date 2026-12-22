/**
 * Checks the project templates (templates/<id>/template.json, owned by this
 * repo): each manifest on its own, then its example project (`example`, e.g.
 * an imported POC) against the project contract and against the template.
 *
 *   npm run templates:check
 *
 * Exits 1 on any error. Warnings are printed and don't fail.
 */
import fs from "node:fs";
import path from "node:path";
import { TemplateManifest, validateAgainstTemplate, validateTemplate } from "../lib/templates/manifest.ts";
import { templateSchema } from "../lib/templates/project-schema.ts";
import { validateProject, type Issue } from "../contract/validate.ts";
import type { ContractProject } from "../contract/schema.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIR = path.join(ROOT, "templates");
let errors = 0;
const report = (what: string, issues: Issue[]) => {
  const e = issues.filter((i) => i.severity === "error");
  errors += e.length;
  console.log(`${e.length ? "✖" : "✔"} ${what}: ${e.length} error${e.length === 1 ? "" : "s"}, ${issues.length - e.length} warning${issues.length - e.length === 1 ? "" : "s"}`);
  for (const i of issues.slice(0, 20)) console.log(`   ${i.severity === "error" ? "✖" : "⚠"} ${i.path}: ${i.message}`);
  if (issues.length > 20) console.log(`   …and ${issues.length - 20} more`);
};

for (const id of fs.readdirSync(DIR).filter((d) => fs.existsSync(path.join(DIR, d, "template.json"))).sort()) {
  const json: unknown = JSON.parse(fs.readFileSync(path.join(DIR, id, "template.json"), "utf8"));
  const issues = validateTemplate(json);
  if (json && typeof json === "object" && "id" in json && json.id !== id) issues.push({ severity: "error", path: "id", message: `"${String(json.id)}" in folder templates/${id}` });
  report(`templates/${id}`, issues);
  const t = TemplateManifest.safeParse(json);
  if (t.success && t.data.uiComponents) {
    const schema = path.join(DIR, id, "schema.json");
    if (!fs.existsSync(schema) || fs.readFileSync(schema, "utf8") !== templateSchema(t.data))
      report(`templates/${id}/schema.json`, [{ severity: "error", path: "schema.json", message: "out of date: run npm run templates:schema" }]);
  }
  if (!t.success || !t.data.example) continue;
  const file = path.join(ROOT, t.data.example);
  if (!fs.existsSync(file)) {
    report(`  example ${t.data.example}`, [{ severity: "error", path: "example", message: "file not found (npm run import-poc brings a POC project in)" }]);
    continue;
  }
  const project: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  const own = validateProject(project);
  report(`  example ${t.data.example}`, [...own, ...(own.some((i) => i.path === "schemaVersion") ? [] : validateAgainstTemplate(project as ContractProject, t.data))]);
}
process.exit(errors ? 1 : 0);
