import { readForm } from "@/lib/request-input";
import { readSheet } from "@/lib/sheet";
import { gate } from "@/lib/server/gate";

/**
 * Reads a client's spreadsheet (.xlsx or .csv, first sheet) for the New
 * project form's import: POST form { file, sheet? } → { headers, rows, sheets, sheet } (the sheet asked for, else the first that is a table). Matching the
 * rows to the draft happens in the form (lib/draft-import.ts), which shows
 * what will change before anything does. Writes nothing. Dev only, like the form.
 */
const MAX_BYTES = 10 * 1048576;

export async function POST(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") return Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 });
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  const wanted = form.get("sheet");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "That sheet is over 10 MB" }, { status: 400 });
  try {
    const sheet = readSheet(file.name, Buffer.from(await file.arrayBuffer()), typeof wanted === "string" && wanted ? wanted : undefined);
    if (!sheet.headers.length) return Response.json({ error: "The sheet is empty" }, { status: 400 });
    return Response.json(sheet);
  } catch (e) {
    return Response.json({ error: `Couldn't read “${file.name}”: ${(e as Error).message}` }, { status: 400 });
  }
}
