import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

/** public/openapi.json (/api-docs.html) lists exactly the routes under app/api. */
test("the API reference matches the routes", () => {
  const inCode: string[] = [];
  for (const file of readdirSync("app/api", { recursive: true }) as string[]) {
    // Sign-in's catch-all is better-auth's; the reference lists its main calls by name.
    if (path.basename(file) !== "route.ts" || file.startsWith("auth")) continue;
    const url = "/api/" + path.dirname(file).replace(/\[(\w+)\]/g, "{$1}");
    for (const [, method] of readFileSync(path.join("app/api", file), "utf8").matchAll(/^export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/gm)) inCode.push(`${method} ${url}`);
  }
  const spec = JSON.parse(readFileSync("public/openapi.json", "utf8")) as { paths: Record<string, object> };
  const listed = Object.entries(spec.paths)
    .filter(([url]) => !url.startsWith("/api/auth/"))
    .flatMap(([url, ops]) => Object.keys(ops).map((m) => `${m.toUpperCase()} ${url}`));
  assert.deepEqual(listed.sort(), inCode.sort());
});
