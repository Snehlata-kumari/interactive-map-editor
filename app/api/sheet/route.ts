import { readForm } from "@/lib/request-input";
import { readWorkbook } from "@/lib/sheet";
import { gate } from "@/lib/server/gate";

/**
 * Reads a spreadsheet (.xlsx, or .csv as one sheet) for the editor's "Area
 * details from a spreadsheet": POST form { file } → { sheets: [{ name, headers,
 * rows }] }. Writes nothing, so it also runs hosted; what the sheet changes is
 * worked out in the browser (lib/areas-import.ts) and shown before it applies.
 */
const MAX_BYTES = 10 * 1048576;

export async function POST(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "That sheet is over 10 MB" }, { status: 400 });
  try {
    const sheets = readWorkbook(file.name, Buffer.from(await file.arrayBuffer()));
    if (!sheets.some((s) => s.headers.length)) return Response.json({ error: "The spreadsheet is empty" }, { status: 400 });
    return Response.json({ sheets });
  } catch (e) {
    return Response.json({ error: `Couldn't read “${file.name}”: ${(e as Error).message}` }, { status: 400 });
  }
}
