import { z } from "zod";
import { gate } from "@/lib/server/gate";
import { addMember, members, removeMember, transfer } from "@/lib/server/team-members";
import { findProject } from "@/lib/server/team-projects";

type Context = { params: Promise<{ id: string }> };
const bad = (error: string) => Response.json({ error, code: 400 }, { status: 400 });
const email = z.string().trim().max(200).pipe(z.email());

/** GET → { members }: everyone on the project can see who else is. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) return found;
  return Response.json({ members: await members(id) }, { headers: { "Cache-Control": "no-store" } });
}

/** POST { email, role } → adds them, or changes their access. Owner or admin. */
export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  const asked = z.object({ email, role: z.enum(["editor", "viewer"]) }).safeParse(await request.json().catch(() => null));
  if (!asked.success) return bad("Enter an email address and their access");
  const done = await addMember(id, asked.data.email, asked.data.role, user!);
  if (done === "owner") return bad("They own this project already");
  if (done === "unknown") return bad("Nobody with that address can sign in yet. Ask an admin to invite them first.");
  return Response.json({ result: done });
}

/** PATCH { owner: userId } → hands the project over to that member. */
export async function PATCH(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  const asked = z.object({ owner: z.string().min(1) }).safeParse(await request.json().catch(() => null));
  if (!asked.success || !(await transfer(id, asked.data.owner))) return bad("Only someone already on the project can become its owner");
  return Response.json({ ok: true });
}

/** DELETE { email } → stops sharing with them. Anyone may remove themselves. */
export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const asked = z.object({ email }).safeParse(await request.json().catch(() => null));
  if (!asked.success) return bad("Whose access?");
  const leaving = asked.data.email.toLowerCase() === user!.email.toLowerCase();
  const found = await findProject(user!, id, leaving ? "view" : "manage");
  if (found instanceof Response) return found;
  await removeMember(id, asked.data.email);
  return Response.json({ ok: true });
}
