/**
 * Module hooks for the tests (no bundler, no extra package): the app's files
 * import each other without an extension ("./geometry") and through the "@/"
 * alias, which Node's own resolver doesn't know. `server-only` guards a file
 * from the browser bundle, so here it is an empty module.
 */
import { existsSync, statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), "..");

/** The file a path means: itself, or with .ts / .tsx, or its index.ts. */
function file(path) {
  for (const candidate of [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
}

export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  let path;
  if (specifier.startsWith("@/")) path = resolvePath(ROOT, specifier.slice(2));
  else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith("file:")) path = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
  const found = path && file(path);
  return found ? next(pathToFileURL(found).href, context) : next(specifier, context);
}
