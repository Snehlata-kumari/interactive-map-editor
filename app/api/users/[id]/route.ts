import { readJson } from "@/lib/request-input";
import { PERSON_CHANGE } from "@/lib/request-schemas";
import { refusedChange } from "@/lib/server/access";
import { gate } from "@/lib/server/gate";
import { changePerson } from "@/lib/server/users";

/** PATCH { role?, disabled?, resetTwoStep? }. Admins only. */

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = await readJson<{ role?: "member" | "admin"; disabled?: boolean; resetTwoStep?: true }>(request, PERSON_CHANGE, "Nothing to change");
  if (body instanceof Response) return body;
  const { id } = await params;
  const why = refusedChange(user!.id, id, body);
  if (why) return Response.json({ error: why }, { status: 409 });
  if (!(await changePerson(id, body))) return Response.json({ error: "No such person" }, { status: 404 });
  return Response.json({ ok: true });
}
