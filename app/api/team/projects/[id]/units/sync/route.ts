import { record } from "@/lib/server/activity";
import { tooMany } from "@/lib/server/limits";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse } from "@/lib/server/publish-request";
import { setUnits } from "@/lib/server/team-units";
import { unitProject } from "@/lib/server/unit-project";
import { readClientUnits } from "@/lib/server/units-sync";

export const maxDuration = 300; // a long list comes page by page

/** POST → reads the client's units API now and sets status, price and area from it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const limited = await tooMany("units-api", user!.id);
  if (limited) return limited;
  const project = await unitProject(id);
  if (!project) return refuse({ status: 404, error: "No such project" });
  const read = await readClientUnits(project);
  if ("error" in read) return refuse(read);
  await setUnits(id, read.units, "api", user!.id);
  await record(user!, "updated units from the client's API", id);
  return Response.json({ updated: read.units.length, problems: read.problems });
}
