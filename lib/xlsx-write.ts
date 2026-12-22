/**
 * Writes a small .xlsx (the client kit's workbooks): text and number cells,
 * bold frozen headers, column widths and dropdowns. No package: the parts are
 * plain XML in an uncompressed zip. Read back by lib/sheet-parse.ts.
 */
export interface WriteSheet {
  name: string;
  /** The first row is the header. */
  rows: (string | number | undefined)[][];
  /** Column position → its allowed texts, listed in the sheet `from` (column, first and last row). */
  choices?: { column: number; from: { sheet: string; column: number; first: number; last: number } }[];
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Files as a stored (uncompressed) zip, with a fixed date so the same content is the same file. */
function zip(files: [string, string][]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], directory: Uint8Array[] = [];
  let offset = 0;
  const header = (signature: number, fields: [number, 2 | 4][]) => {
    const b = new DataView(new ArrayBuffer(4 + fields.reduce((n, [, size]) => n + size, 0)));
    b.setUint32(0, signature, true);
    let at = 4;
    for (const [v, size] of fields) {
      if (size === 2) b.setUint16(at, v, true);
      else b.setUint32(at, v, true);
      at += size;
    }
    return new Uint8Array(b.buffer);
  };
  for (const [name, text] of files) {
    const n = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const common: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x5a21, 2], [crc, 4], [data.length, 4], [data.length, 4], [n.length, 2], [0, 2]];
    const local = header(0x04034b50, common);
    parts.push(local, n, data);
    directory.push(header(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), n);
    offset += local.length + n.length + data.length;
  }
  const size = directory.reduce((s, x) => s + x.length, 0);
  const end = header(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2]]);
  const all = [...parts, ...directory, end];
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let at = 0;
  for (const x of all) {
    out.set(x, at);
    at += x.length;
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const letter = (i: number): string => (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

export function writeXlsx(sheets: WriteSheet[]): Uint8Array {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const M = "http://schemas.openxmlformats.org", S = `${M}/spreadsheetml/2006/main`, R = `${M}/officeDocument/2006/relationships`, P = `${M}/package/2006`;
  const strings: string[] = [], known = new Map<string, number>();
  const text = (s: string) => {
    if (!known.has(s)) known.set(s, strings.push(s) - 1);
    return known.get(s)!;
  };
  const xml = sheets.map((s) => {
    const cols = s.rows[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, Math.max(9, ...s.rows.map((r) => String(r[i] ?? "").length + 3)))}" customWidth="1"/>`).join("");
    const rows = s.rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => (v === undefined || v === "" ? "" : typeof v === "number" ? `<c r="${letter(x)}${y + 1}"><v>${v}</v></c>` : `<c r="${letter(x)}${y + 1}" t="s"${y ? "" : ' s="1"'}><v>${text(v)}</v></c>`)).join("")}</row>`).join("");
    const rules = (s.choices ?? []).map((c) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${letter(c.column)}2:${letter(c.column)}5000"><formula1>'${esc(c.from.sheet)}'!$${letter(c.from.column)}$${c.from.first}:$${letter(c.from.column)}$${c.from.last}</formula1></dataValidation>`);
    return `${head}<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData>${rules.length ? `<dataValidations count="${rules.length}">${rules.join("")}</dataValidations>` : ""}</worksheet>`;
  });
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  return zip([
    ["[Content_Types].xml", `${head}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${type}sharedStrings+xml"/></Types>`],
    ["_rels/.rels", `${head}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${head}<workbook xmlns="${S}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${head}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId98" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId99" Type="${R}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
    ["xl/styles.xml", `${head}<styleSheet xmlns="${S}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
    ["xl/sharedStrings.xml", `${head}<sst xmlns="${S}" uniqueCount="${strings.length}">${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join("")}</sst>`],
    ...xml.map((x, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ]);
}
