import "server-only";
import { inflateRawSync } from "node:zlib";
import { csvSheet, isCsv, readCsv, utf8, xlsxParts, xlsxSheet, xlsxWorkbook, type Sheet } from "./sheet-parse";

/**
 * One sheet of a spreadsheet as a header row + data rows of text — .xlsx or
 * .csv, on the server. Small and dependency-free: the reading itself is
 * lib/sheet-parse.ts (shared with the hosted editor's lib/sheet-browser.ts);
 * this only unzips with Node's zlib.
 */
export type { Sheet } from "./sheet-parse";

/** The .xlsx's XML parts as text, by name. */
const unzip = (data: Buffer) => Object.fromEntries(xlsxParts(data).map((p) => [p.name, utf8(p.method === 8 ? inflateRawSync(p.raw) : p.raw)]));

export function readSheet(name: string, data: Buffer, wanted?: string): Sheet {
  if (isCsv(name, data)) return csvSheet(name, data.toString("utf8"));
  return xlsxSheet(unzip(data), wanted);
}

/** Every sheet of a workbook (a .csv: the one), for files whose sheets work together. */
export function readWorkbook(name: string, data: Buffer): { name: string; headers: string[]; rows: string[][] }[] {
  if (isCsv(name, data)) return [{ name, ...readCsv(data.toString("utf8")) }];
  return xlsxWorkbook(unzip(data));
}
