import { record } from "@/lib/server/activity";
import { readJson } from "@/lib/request-input";
import { UNIT_LIST } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse } from "@/lib/server/publish-request";
import { setUnits } from "@/lib/server/team-units";
import { unitsState, unknownUnits } from "@/lib/server/unit-project";
import type { UnitValues } from "@/lib/unit-data";

type Context = { params: Promise<{ id: string }> };
const state = async (id: string) => Response.json(await unitsState(id), { headers: { "Cache-Control": "no-store" } });

/** GET → every unit, what the project says and what was set over it.
 *  PUT { units: [{ id, status?, price?, area?, extra? }] } sets several; null clears a field. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "view");
  return id instanceof Response ? id : state(id);
}

export async function PUT(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const asked = await readJson<{ units: ({ id: string } & UnitValues)[] }>(request, UNIT_LIST);
  if (asked instanceof Response) return asked;
  const unknown = await unknownUnits(id, asked.units);
  if (!unknown) return refuse({ status: 404, error: "No such project" });
  if (unknown.length) return refuse({ status: 404, error: `No unit "${unknown[0]}"${unknown.length > 1 ? ` (and ${unknown.length - 1} more)` : ""}` });
  const units = asked.units.map(({ id: unit, status, price, area, extra }) => ({ id: unit, status, price, area, extra }));
  await setUnits(id, units, "manual", user!.id);
  await record(user!, "changed unit data", id, { detail: `${units.length} unit${units.length === 1 ? "" : "s"}`, repeats: true });
  return state(id);
}
