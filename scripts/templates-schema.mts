/** Writes templates/<id>/schema.json for every template with uiComponents (manifest format 1.2). */
import fs from "node:fs";
import path from "node:path";
import { TemplateManifest } from "../lib/templates/manifest.ts";
import { templateSchema } from "../lib/templates/project-schema.ts";

const DIR = path.resolve(import.meta.dirname, "../templates");
for (const id of fs.readdirSync(DIR).sort()) {
  const file = path.join(DIR, id, "template.json");
  if (!fs.existsSync(file)) continue;
  const t = TemplateManifest.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  if (!t.uiComponents) continue;
  fs.writeFileSync(path.join(DIR, id, "schema.json"), templateSchema(t));
  console.log(`✔ templates/${id}/schema.json`);
}
