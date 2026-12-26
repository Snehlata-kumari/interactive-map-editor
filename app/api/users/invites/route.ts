import { z } from "zod";
import { gate } from "@/lib/server/gate";
import { sendMail } from "@/lib/server/mail";
import { invite, removeInvite } from "@/lib/server/users";

/** POST { email, role } invites; DELETE { email } takes it back. Admins only. */
const email = z.email().max(200);
const INVITE = z.object({ email, role: z.enum(["member", "admin"]).default("member") });

export async function POST(request: Request) {
  const { refused, user } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = INVITE.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Enter a full email address" }, { status: 400 });
  if (!(await invite(body.data.email, body.data.role, user!.id))) return Response.json({ error: "That person already has an account" }, { status: 409 });
  const emailed = await sendMail({
    to: body.data.email,
    subject: "You're invited to the Map Editor",
    text: `${user!.name} invited you to the Map Editor. Create your account with this email address:\n\n${new URL("/sign-up", process.env.BETTER_AUTH_URL)}`,
  });
  return Response.json({ emailed }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { refused } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = z.object({ email }).safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "No such invitation" }, { status: 400 });
  await removeInvite(body.data.email);
  return Response.json({ ok: true });
}
