import { record } from "@/lib/server/activity";
import { removeApiKey } from "@/lib/server/api-keys";
import { gate } from "@/lib/server/gate";
import { findProject } from "@/lib/server/team-projects";

/** DELETE → the key stops working at once. Owner or admin. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; keyId: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id, keyId } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  if (!(await removeApiKey(id, keyId))) return Response.json({ error: "No such key", code: 404 }, { status: 404 });
  await record(user!, "removed an API key", id);
  return Response.json({ ok: true });
}
