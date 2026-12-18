import "server-only";
import { inflateRawSync } from "node:zlib";

/**
 * One sheet of a spreadsheet as a header row + data rows of text — .xlsx or
 * .csv. Small and dependency-free (an .xlsx is a zip of XML).
 *
 * A workbook can hold several sheets: `sheets` names them all and `sheet` is
 * the one read — the one asked for, else the first that looks like a table
 * (not a "How to use" / "Read me" page with one column of sentences).
 */
export interface Sheet {
  headers: string[];
  rows: string[][];
  /** Every sheet's name, in the workbook's order (a .csv: just its file name). */
  sheets: string[];
  /** The sheet these headers and rows came from. */
  sheet: string;
}

export function readSheet(name: string, data: Buffer, wanted?: string): Sheet {
  if (/\.csv$/i.test(name) || !isZip(data)) return { ...readCsv(data.toString("utf8")), sheets: [name], sheet: name };
  return readXlsx(data, wanted);
}

/** Every sheet of a workbook (a .csv: the one), for files whose sheets work together. */
export function readWorkbook(name: string, data: Buffer): { name: string; headers: string[]; rows: string[][] }[] {
  if (/\.csv$/i.test(name) || !isZip(data)) return [{ name, ...readCsv(data.toString("utf8")) }];
  const { book, parsed } = openXlsx(data);
  return book.filter((b) => b.xml).map((b) => ({ name: b.name, ...parsed(b.xml!) }));
}

/** Pages that explain the file rather than hold its rows. */
const NOTES = /^(how|read ?me|readme|instruction|about|notes?|help|guide)/i;

const isZip = (b: Buffer) => b.length > 4 && b.readUInt32LE(0) === 0x04034b50;

function unzip(zip: Buffer): Record<string, string> {
  const out: Record<string, string> = {};
  let eocd = zip.length - 22;
  while (eocd >= 0 && zip.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Not a readable .xlsx file");
  let p = zip.readUInt32LE(eocd + 16);
  for (let n = zip.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = zip.readUInt16LE(p + 10), size = zip.readUInt32LE(p + 20), nameLen = zip.readUInt16LE(p + 28);
    const extra = zip.readUInt16LE(p + 30), comment = zip.readUInt16LE(p + 32), local = zip.readUInt32LE(p + 42);
    const name = zip.toString("utf8", p + 46, p + 46 + nameLen);
    if (/^xl\/(sharedStrings|workbook|worksheets\/sheet\d+)\.xml$|^xl\/_rels\/workbook\.xml\.rels$/.test(name)) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const raw = zip.subarray(start, start + size);
      out[name] = (method === 8 ? inflateRawSync(raw) : raw).toString("utf8");
    }
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const colIndex = (col: string) => [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** A tag's attributes by name (their order differs between writers). */
const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [m[1], decode(m[2])]));

/** The workbook's readable sheets, each parsed on demand. */
function openXlsx(data: Buffer) {
  const files = unzip(data);
  const shared = [...(files["xl/sharedStrings.xml"] ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decode([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
  const targets = new Map([...(files["xl/_rels/workbook.xml.rels"] ?? "").matchAll(/<Relationship\b[^>]*>/g)].map((m) => attrs(m[0])).map((a) => [a.Id, a.Target] as const));
  const listed = [...(files["xl/workbook.xml"] ?? "").matchAll(/<sheet\b[^>]*>/g)].map((m) => attrs(m[0]));
  const book = listed.map((a, i) => ({ name: a.name || `Sheet ${i + 1}`, xml: files[`xl/${(targets.get(a["r:id"]) ?? "").replace(/^\/?xl\//, "")}`] }));
  if (!book.some((b) => b.xml) && files["xl/worksheets/sheet1.xml"]) book.splice(0, book.length, { name: "Sheet 1", xml: files["xl/worksheets/sheet1.xml"] });
  if (!book.some((b) => b.xml)) throw new Error("The spreadsheet has no sheet");

  const parsed = (xml: string): Omit<Sheet, "sheets" | "sheet"> => {
    const grid: string[][] = [];
    for (const r of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const row: string[] = [];
      for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const v = c[3]?.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? c[3]?.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
        if (v !== undefined) row[colIndex(c[1])] = /t="s"/.test(c[2]) ? shared[+v] : decode(v);
      }
      grid.push(Array.from(row, (v) => v ?? ""));
    }
    return toSheet(grid);
  };

  return { book, parsed };
}

function readXlsx(data: Buffer, wanted?: string): Sheet {
  const { book, parsed } = openXlsx(data);
  const readable = book.filter((b) => b.xml);
  const pick = wanted ? readable.find((b) => b.name === wanted) : undefined;
  if (wanted && !pick) throw new Error(`There is no sheet called “${wanted}”`);
  let sheet = pick && { ...parsed(pick.xml!), name: pick.name };
  if (!sheet) {
    // The first sheet that is a table; else the first one there is.
    for (const b of readable) {
      const s = parsed(b.xml!);
      if (!sheet) sheet = { ...s, name: b.name };
      if (!NOTES.test(b.name) && s.headers.filter(Boolean).length > 1) {
        sheet = { ...s, name: b.name };
        break;
      }
    }
  }
  return { headers: sheet!.headers, rows: sheet!.rows, sheets: book.map((b) => b.name), sheet: sheet!.name };
}

function readCsv(text: string): { headers: string[]; rows: string[][] } {
  const grid: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const sep = (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); grid.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); grid.push(row); }
  return toSheet(grid);
}

function toSheet(grid: string[][]): { headers: string[]; rows: string[][] } {
  const rows = grid.filter((r) => r.some((v) => v.trim()));
  const headers = (rows.shift() ?? []).map((h) => h.replace(/^﻿/, "").trim());
  // A writer leaves out trailing empty cells: give every row a cell per header, so a reader needn't check.
  return { headers, rows: rows.map((r) => (r.length < headers.length ? [...r, ...Array<string>(headers.length - r.length).fill("")] : r)) };
}
