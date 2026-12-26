import { readJson } from "@/lib/request-input";
import { NEW_API_KEY } from "@/lib/request-schemas";
import { record } from "@/lib/server/activity";
import { apiKeys, createApiKey, MAX_KEYS } from "@/lib/server/api-keys";
import { gate } from "@/lib/server/gate";
import { findProject } from "@/lib/server/team-projects";

type Context = { params: Promise<{ id: string }> };

/** GET → { keys }; POST { name } → { key }, shown only this once. Owner or admin. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  return Response.json({ keys: await apiKeys(id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  const asked = await readJson<{ name: string }>(request, NEW_API_KEY, "Give the key a name");
  if (asked instanceof Response) return asked;
  const name = asked.name.trim();
  const key = await createApiKey(id, name, user!.id);
  if (!key) return Response.json({ error: `A project can have ${MAX_KEYS} keys. Remove one first`, code: 409 }, { status: 409 });
  await record(user!, "added an API key", id, { detail: name });
  return Response.json({ key }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
