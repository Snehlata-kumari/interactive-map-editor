/** The client kit's generated files, by path: a workbook per template and the API spec. */
import fs from "node:fs";
import path from "node:path";
import { unitsOpenApi } from "../contract/units-api.ts";
import { workbook } from "../lib/client-kit.ts";
import type { ContractTemplate } from "../lib/templates/manifest.ts";
import { writeXlsx } from "../lib/xlsx-write.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
export const loadTemplates = (): ContractTemplate[] =>
  fs
    .readdirSync(path.join(ROOT, "templates"))
    .map((d) => path.join(ROOT, "templates", d, "template.json"))
    .filter((f) => fs.existsSync(f))
    .map((f) => JSON.parse(fs.readFileSync(f, "utf8")) as ContractTemplate);

export const kitFiles = (): [string, Uint8Array][] => [
  [path.join(ROOT, "client-kit/units-api.openapi.json"), Buffer.from(JSON.stringify(unitsOpenApi(), null, 2) + "\n")],
  ...loadTemplates().map((t): [string, Uint8Array] => [path.join(ROOT, "client-kit/workbooks", `${t.id}.xlsx`), writeXlsx(workbook(t))]),
];
