import { record } from "@/lib/server/activity";
import { readJson } from "@/lib/request-input";
import { MEMBER, MEMBER_EMAIL, NEW_OWNER } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { addMember, members, removeMember, transfer } from "@/lib/server/team-members";
import { findProject } from "@/lib/server/team-projects";

type Context = { params: Promise<{ id: string }> };
const bad = (error: string) => Response.json({ error, code: 400 }, { status: 400 });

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
  const asked = await readJson<{ email: string; role: "editor" | "viewer" }>(request, MEMBER, "Enter an email address and their access");
  if (asked instanceof Response) return asked;
  const done = await addMember(id, asked.email, asked.role, user!);
  if (done === "owner") return bad("They own this project already");
  if (done === "unknown") return bad("Nobody with that address can sign in yet. Ask an admin to invite them first.");
  await record(user!, "shared", id, { detail: `${asked.email.toLowerCase()} (${asked.role})` });
  return Response.json({ result: done });
}

/** PATCH { owner: userId } → hands the project over to that member. */
export async function PATCH(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "manage");
  if (found instanceof Response) return found;
  const refusal = "Only someone already on the project can become its owner";
  const asked = await readJson<{ owner: string }>(request, NEW_OWNER, refusal);
  if (asked instanceof Response) return asked;
  if (!(await transfer(id, asked.owner))) return bad(refusal);
  await record(user!, "changed the owner", id);
  return Response.json({ ok: true });
}

/** DELETE { email } → stops sharing with them. Anyone may remove themselves. */
export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const asked = await readJson<{ email: string }>(request, MEMBER_EMAIL, "Whose access?");
  if (asked instanceof Response) return asked;
  const leaving = asked.email.toLowerCase() === user!.email.toLowerCase();
  const found = await findProject(user!, id, leaving ? "view" : "manage");
  if (found instanceof Response) return found;
  await removeMember(id, asked.email);
  await record(user!, "stopped sharing", id, { detail: asked.email.toLowerCase() });
  return Response.json({ ok: true });
}
