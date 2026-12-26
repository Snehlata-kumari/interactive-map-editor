import { record } from "@/lib/server/activity";
import { readForm } from "@/lib/request-input";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse } from "@/lib/server/publish-request";
import { setUnits } from "@/lib/server/team-units";
import { unitProject } from "@/lib/server/unit-project";
import { readWorkbook } from "@/lib/sheet";
import { planUnitSheet } from "@/lib/unit-data";

const MAX_BYTES = 10 * 1048576;

/** POST form { file, apply? } → what an .xlsx or .csv of units would change; with apply=1, changes it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const form = await readForm(request);
  if (form instanceof Response) return form;
  const file = form.get("file");
  if (!(file instanceof File)) return refuse({ status: 400, error: "No file" });
  if (file.size > MAX_BYTES) return refuse({ status: 413, error: "That sheet is over 10 MB" });
  const project = await unitProject(id);
  if (!project) return refuse({ status: 404, error: "No such project" });
  let sheets;
  try {
    sheets = readWorkbook(file.name, Buffer.from(await file.arrayBuffer())).filter((s) => s.headers.length);
  } catch {
    return refuse({ status: 400, error: "That file couldn't be read as a spreadsheet" });
  }
  // The sheet of the workbook that changes the most.
  const plans = sheets.map((s) => ({ sheet: s.name, ...planUnitSheet(s.headers, s.rows, project) }));
  const plan = plans.sort((a, b) => b.changes.length - a.changes.length)[0];
  if (!plan) return refuse({ status: 400, error: "The spreadsheet is empty" });
  const applied = form.get("apply") === "1";
  if (applied) {
    await setUnits(id, plan.changes, "sheet", user!.id);
    await record(user!, "changed unit data from a sheet", id, { detail: file.name });
  }
  return Response.json({ ...plan, applied });
}
