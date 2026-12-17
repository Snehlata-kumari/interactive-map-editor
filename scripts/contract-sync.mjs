#!/usr/bin/env node
/**
 * The project contract (contract/) and the templates built on it (templates/)
 * are owned by the POC repo (interactive-map-poc) and copied here unchanged;
 * they are never edited in this repo. Repos stay independent: nothing imports
 * across them.
 *
 *   npm run contract:sync                    # copy ../interactive-map-poc/{contract,templates} here
 *   npm run contract:sync -- --from <dir>    # another checkout of the POC repo
 *   npm run contract:sync -- --check         # fail if either folder differs from the source (no writes)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const at = args.indexOf("--from");
const repo = path.resolve(at >= 0 ? args[at + 1] : path.join(ROOT, "..", "interactive-map-poc"));
const check = args.includes("--check");

// The folders copied, each with a file that must be there.
const FOLDERS = [
  ["contract", "schema.ts"],
  ["templates", "README.md"],
];

/** Every file under dir, as paths relative to it. */
const files = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.relative(dir, path.join(d.parentPath, d.name))).sort()
    : [];

let failed = false;
for (const [folder, marker] of FOLDERS) {
  const from = path.join(repo, folder);
  const to = path.join(ROOT, folder);
  if (!fs.existsSync(path.join(from, marker))) {
    console.error(`✖ No ${folder}/ at ${from} (pass --from <the POC repo>)`);
    process.exit(2);
  }
  const source = files(from);
  const local = files(to);
  const changed = source.filter((f) => !local.includes(f) || !fs.readFileSync(path.join(from, f)).equals(fs.readFileSync(path.join(to, f))));
  const extra = local.filter((f) => !source.includes(f));

  if (check) {
    if (!changed.length && !extra.length) {
      console.log(`✔ ${folder}/ matches ${path.relative(ROOT, from)} (${source.length} files)`);
      continue;
    }
    for (const f of changed) console.log(`✖ differs: ${folder}/${f}`);
    for (const f of extra) console.log(`✖ not in the source: ${folder}/${f}`);
    failed = true;
    continue;
  }

  for (const f of changed) {
    fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true });
    fs.copyFileSync(path.join(from, f), path.join(to, f));
  }
  for (const f of extra) fs.rmSync(path.join(to, f));
  console.log(`✔ ${folder}/ synced from ${path.relative(ROOT, from)}: ${changed.length} copied, ${extra.length} removed, ${source.length} files`);
}
if (failed) {
  console.log("Run npm run contract:sync (never edit these folders here: change them in the POC repo).");
  process.exit(1);
}
