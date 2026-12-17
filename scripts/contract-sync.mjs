#!/usr/bin/env node
/**
 * The project contract (contract/) is owned by the POC repo
 * (interactive-map-poc/contract) and copied here unchanged; it is never
 * edited in this repo. Repos stay independent: nothing imports across them.
 *
 *   npm run contract:sync                    # copy ../interactive-map-poc/contract → contract/
 *   npm run contract:sync -- --from <dir>    # another checkout of the POC's contract/
 *   npm run contract:sync -- --check         # fail if contract/ differs from the source (no writes)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const at = args.indexOf("--from");
const from = path.resolve(at >= 0 ? args[at + 1] : path.join(ROOT, "..", "interactive-map-poc", "contract"));
const check = args.includes("--check");
const to = path.join(ROOT, "contract");

if (!fs.existsSync(path.join(from, "schema.ts"))) {
  console.error(`✖ No contract at ${from} (pass --from <the POC repo's contract/ folder>)`);
  process.exit(2);
}

/** Every file under dir, as paths relative to it. */
const files = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.relative(dir, path.join(d.parentPath, d.name))).sort()
    : [];

const source = files(from);
const local = files(to);
const changed = source.filter((f) => !local.includes(f) || !fs.readFileSync(path.join(from, f)).equals(fs.readFileSync(path.join(to, f))));
const extra = local.filter((f) => !source.includes(f));

if (check) {
  if (!changed.length && !extra.length) {
    console.log(`✔ contract/ matches ${path.relative(ROOT, from)} (${source.length} files)`);
    process.exit(0);
  }
  for (const f of changed) console.log(`✖ differs: contract/${f}`);
  for (const f of extra) console.log(`✖ not in the source: contract/${f}`);
  console.log("Run npm run contract:sync (never edit contract/ here: change it in the POC repo).");
  process.exit(1);
}

for (const f of changed) {
  fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true });
  fs.copyFileSync(path.join(from, f), path.join(to, f));
}
for (const f of extra) fs.rmSync(path.join(to, f));
console.log(`✔ contract/ synced from ${path.relative(ROOT, from)}: ${changed.length} copied, ${extra.length} removed, ${source.length} files`);
