import { record } from "@/lib/server/activity";
import { readJson } from "@/lib/request-input";
import { UNIT_VALUES } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse } from "@/lib/server/publish-request";
import { setUnits, storedUnits } from "@/lib/server/team-units";
import { unknownUnits } from "@/lib/server/unit-project";
import type { UnitValues } from "@/lib/unit-data";

/** PATCH { status?, price?, area?, extra? } → { unit }; null puts a field back to "as published". */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; hotspotId: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const asked = await readJson<UnitValues>(request, UNIT_VALUES);
  if (asked instanceof Response) return asked;
  const { hotspotId } = await params;
  const { status, price, area, extra } = asked;
  const unit = { id: hotspotId, status, price, area, extra };
  const unknown = await unknownUnits(id, [unit]);
  if (!unknown || unknown.length) return refuse({ status: 404, error: `No unit "${hotspotId}"` });
  await setUnits(id, [unit], "manual", user!.id);
  await record(user!, "changed unit data", id, { detail: hotspotId, repeats: true });
  return Response.json({ unit: (await storedUnits(id)).find((u) => u.id === hotspotId) ?? null });
}
