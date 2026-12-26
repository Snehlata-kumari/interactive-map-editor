import { z } from "zod";
import { refusedChange } from "@/lib/server/access";
import { gate } from "@/lib/server/gate";
import { changePerson } from "@/lib/server/users";

/** PATCH { role?, disabled?, resetTwoStep? }. Admins only. */
const CHANGE = z.object({ role: z.enum(["member", "admin"]).optional(), disabled: z.boolean().optional(), resetTwoStep: z.literal(true).optional() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = CHANGE.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Nothing to change" }, { status: 400 });
  const { id } = await params;
  const why = refusedChange(user!.id, id, body.data);
  if (why) return Response.json({ error: why }, { status: 409 });
  if (!(await changePerson(id, body.data))) return Response.json({ error: "No such person" }, { status: 404 });
  return Response.json({ ok: true });
}
