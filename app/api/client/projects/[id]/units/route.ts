import { readJson } from "@/lib/request-input";
import { UNIT_LIST } from "@/lib/request-schemas";
import { record } from "@/lib/server/activity";
import { apiKeyFor } from "@/lib/server/api-keys";
import { tooMany } from "@/lib/server/limits";
import { setUnits } from "@/lib/server/team-units";
import { unitsState, unknownUnits } from "@/lib/server/unit-project";
import type { UnitValues } from "@/lib/unit-data";

/**
 * For a client's own system, signed in with one of the project's API keys
 * (`Authorization: Bearer mek_…`), not as a person.
 * GET → { units, statuses }; PUT { units: [{ id, status?, price?, area?, extra? }] }
 * → { updated }; null puts a field back to "as published". All or none.
 */
type Context = { params: Promise<{ id: string }> };
const none = () => Response.json({ error: "No such project", code: 404 }, { status: 404 });

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const key = await apiKeyFor(request, id);
  if (key instanceof Response) return key;
  const limited = await tooMany("client-api", key.id);
  if (limited) return limited;
  const state = await unitsState(id);
  if (!state) return none();
  const units = state.units.map(({ id: unit, label, published, set }) => ({
    id: unit,
    label,
    status: set?.status ?? published.status ?? null,
    price: set?.price ?? published.price ?? null,
    area: set?.area ?? published.area ?? null,
    extra: set?.extra ?? null,
  }));
  return Response.json({ units, statuses: state.statuses }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  const key = await apiKeyFor(request, id);
  if (key instanceof Response) return key;
  const limited = await tooMany("client-api", key.id);
  if (limited) return limited;
  const asked = await readJson<{ units: ({ id: string } & UnitValues)[] }>(request, UNIT_LIST);
  if (asked instanceof Response) return asked;
  const unknown = await unknownUnits(id, asked.units);
  if (!unknown) return none();
  if (unknown.length) return Response.json({ error: `No unit "${unknown[0]}"${unknown.length > 1 ? ` (and ${unknown.length - 1} more)` : ""}`, code: 404 }, { status: 404 });
  const units = asked.units.map(({ id: unit, status, price, area, extra }) => ({ id: unit, status, price, area, extra }));
  await setUnits(id, units, "api", null);
  await record({ name: `API key “${key.name}”` }, "changed unit data", id, { detail: `${units.length} unit${units.length === 1 ? "" : "s"}`, repeats: true });
  return Response.json({ updated: units.length });
}
