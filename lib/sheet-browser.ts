import { csvSheet, isCsv, utf8, xlsxParts, xlsxSheet, type Sheet, type ZipPart } from "./sheet-parse";

/**
 * Reading a spreadsheet in the browser (the hosted editor, where there is no
 * server to send it to): the same reader as lib/sheet.ts, unzipping with the
 * browser's DecompressionStream.
 */
async function inflate(p: ZipPart): Promise<string> {
  if (p.method !== 8) return utf8(p.raw);
  const stream = new Blob([p.raw.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return utf8(new Uint8Array(await new Response(stream).arrayBuffer()));
}

export async function readSheetInBrowser(file: File, wanted?: string): Promise<Sheet> {
  const data = new Uint8Array(await file.arrayBuffer());
  if (isCsv(file.name, data)) return csvSheet(file.name, utf8(data));
  const parts = xlsxParts(data);
  const files = Object.fromEntries(await Promise.all(parts.map(async (p) => [p.name, await inflate(p)] as const)));
  return xlsxSheet(files, wanted);
}
