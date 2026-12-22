/**
 * Does what a client sent follow the standard (client-kit/)?
 *
 *   npm run kit:check -- --template floors-first --sheet units.xlsx --files ./assets
 *   npm run kit:check -- --api https://api.example.com/v1/projects/p1/units
 *
 * Any mix of --sheet (needs --template), --files and --api; with a sheet and
 * an API, their units are compared too. The API's token is read from
 * UNITS_API_TOKEN, never from the command line. Exits with 1 on any error.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { checkApi, checkFiles, checkSheet, compareIds, type Finding } from "../lib/client-kit.ts";
import { readWorkbook } from "../lib/sheet.ts";
import { loadTemplates } from "./kit-files.mts";

const usage = (message: string): never => {
  console.error(`${message}\nUsage: npm run kit:check -- [--template <id> --sheet <file>] [--files <folder>] [--api <url>]`);
  process.exit(2);
};
const { values: args } = (() => {
  try {
    return parseArgs({ options: { template: { type: "string" }, sheet: { type: "string" }, files: { type: "string" }, api: { type: "string" } } });
  } catch (e) {
    return usage((e as Error).message);
  }
})();
if (!args.sheet && !args.files && !args.api) usage("Nothing to check");
const templates = loadTemplates();
const template = templates.find((t) => t.id === args.template);
if (args.sheet && !template) usage(`--sheet needs --template: ${templates.map((t) => t.id).join(", ")}`);

let failed = false;
const report = (title: string, findings: Finding[], good: string) => {
  const errors = findings.filter((f) => f.level === "error");
  failed ||= errors.length > 0;
  console.log(`${errors.length ? "✖" : "✔"} ${title}: ${errors.length ? `${errors.length} to fix` : good}`);
  for (const f of findings.slice(0, 40)) console.log(`   ${f.level === "error" ? "fix " : "note"} ${f.text}`);
  if (findings.length > 40) console.log(`   … ${findings.length - 40} more`);
};
try {
  let sheetIds: string[] | undefined, apiIds: string[] | undefined;
  if (args.sheet && template) {
    const [sheet] = readWorkbook(args.sheet, fs.readFileSync(args.sheet));
    const { ids, findings } = checkSheet(template, sheet.headers, sheet.rows);
    sheetIds = ids;
    report(`Sheet ${path.basename(args.sheet)}`, findings, `${ids.length} units`);
  }
  if (args.api) {
    const { ids, findings } = await checkApi(args.api, process.env.UNITS_API_TOKEN ?? "");
    apiIds = ids;
    report("API", findings, `${ids.length} units`);
  }
  if (sheetIds && apiIds) report("Sheet and API", compareIds(sheetIds, apiIds), "the same units");
  if (args.files) {
    const root = args.files;
    const files = (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => fs.statSync(path.join(root, f)).isFile()).map((f) => f.split(path.sep).join("/"));
    const types = (template ? [template] : templates).flatMap((t) => Object.values(t.fields).flat()).flatMap((f) => f.options?.map((o) => o.value) ?? []);
    report(`Files in ${path.basename(path.resolve(root))}`, checkFiles(files, sheetIds ?? apiIds ?? [], types), `${files.length} files`);
    if (!sheetIds && !apiIds) console.log("   note Without --sheet or --api the unit IDs in file names can't be checked");
  }
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  failed = true;
}
process.exit(failed ? 1 : 0);
