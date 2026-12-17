/**
 * Imports a POC project (the POC repo's data/pocs/<slug>/project.json, in the
 * project contract's format) to edit here:
 *
 *   npm run import-poc -- ../interactive-map-poc/data/pocs/coral-bay/project.json
 *   npm run import-poc -- <project.json> --public <the POC's public/> --name coral-bay --force --no-media
 *
 * - Checks the file against the contract (contract/, synced from the POC repo);
 *   any error stops the import.
 * - Writes it unchanged to data/projects/<name>/project.json (default name:
 *   its folder, e.g. coral-bay). Open it from Projects ▾. The editor saves it
 *   back in the same format (lib/contract-adapter.ts), so it can be copied back
 *   to the POC repo as is.
 * - Copies every file the project uses (scene images, videos, icons, unit
 *   plans, photos, VR tours, galleries, brochures: any root-relative file
 *   path in it, and its assets) from the POC's public/ to the same paths in
 *   this public/, so no path in the file changes and the project is complete
 *   here (the POC site's npm run project:pull downloads them back).
 * Never overwrites a project without --force, and never touches the open
 * project (data/project.json).
 */
import fs from "node:fs";
import path from "node:path";
import { validateProject } from "../contract/validate.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const option = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const input = args.find((a, i) => !a.startsWith("--") && !["--public", "--name"].includes(args[i - 1]));
const fail = (message: string): never => {
  console.error(`✖ ${message}`);
  process.exit(1);
};
if (!input) fail("Usage: npm run import-poc -- <POC project.json> [--public <dir>] [--name <id>] [--force] [--no-media]");

const file = path.resolve(input!);
const text = fs.readFileSync(file, "utf8");
const json: unknown = JSON.parse(text);
const issues = validateProject(json);
const errors = issues.filter((i) => i.severity === "error");
if (errors.length) fail(`${path.relative(process.cwd(), file)} doesn't match the contract:\n${errors.slice(0, 20).map((i) => `  ${i.path}: ${i.message}`).join("\n")}`);

const name = (option("--name") ?? path.basename(path.dirname(file))).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
if (!name || name === "current") fail(`"${name}" can't be a project name: pass --name`);
const out = path.join(ROOT, "data", "projects", name, "project.json");
const flat = path.join(ROOT, "data", "projects", `${name}.json`);
if ((fs.existsSync(out) || fs.existsSync(flat)) && !args.includes("--force")) fail(`data/projects/${name} exists: pass --force to replace it, or --name for another name`);

// Every file the project uses: root-relative file paths anywhere in it, and its assets.
const project = json as { name: string; scenes: unknown[]; assets?: Record<string, { path?: string }> };
const wanted = new Set<string>();
const walk = (node: unknown): void => {
  if (typeof node === "string") {
    if (/^\/[^/]/.test(node) && /\.[a-z0-9]{2,5}$/i.test(node) && !node.includes("..")) wanted.add(node);
  } else if (Array.isArray(node)) node.forEach(walk);
  else if (node && typeof node === "object") Object.values(node).forEach(walk);
};
walk(project);
for (const a of Object.values(project.assets ?? {})) if (a.path?.startsWith("/")) wanted.add(a.path);
const local = [...wanted].sort();

const publicFrom = path.resolve(option("--public") ?? path.join(path.dirname(file), "..", "..", "..", "public"));
let copied = 0;
let same = 0;
let bytes = 0;
const missing: string[] = [];
if (!args.includes("--no-media")) {
  if (!fs.existsSync(publicFrom)) fail(`No public folder at ${publicFrom}: pass --public <the POC's public/>`);
  for (const src of local) {
    const from = path.join(publicFrom, src);
    const to = path.join(ROOT, "public", src);
    if (!from.startsWith(publicFrom + path.sep) || !to.startsWith(path.join(ROOT, "public") + path.sep)) fail(`Path outside public/: ${src}`);
    if (!fs.existsSync(from)) {
      missing.push(src);
      continue;
    }
    const data = fs.readFileSync(from);
    if (fs.existsSync(to) && fs.readFileSync(to).equals(data)) {
      same++;
      continue;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, data);
    copied++;
    bytes += data.length;
  }
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, text);
if (fs.existsSync(flat)) fs.rmSync(flat);

console.log(`✔ ${project.name} → data/projects/${name}/project.json (${project.scenes.length} scenes, unchanged; ${issues.length} contract warnings)`);
if (!args.includes("--no-media"))
  console.log(`  files the project uses: ${local.length} — ${copied} copied (${(bytes / 1e6).toFixed(1)} MB), ${same} already here${missing.length ? `, ${missing.length} missing in the POC too: ${missing.join(", ")}` : ""}`);
console.log("  Open it from Projects ▾ in the editor.");
