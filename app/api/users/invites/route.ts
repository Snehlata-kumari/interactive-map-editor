import { renderEmail } from "@/lib/email-template";
import { readJson } from "@/lib/request-input";
import { MEMBER_EMAIL, SITE_INVITE } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { sendMail } from "@/lib/server/mail";
import { invite, removeInvite } from "@/lib/server/users";

/** POST { email, role } invites; DELETE { email } takes it back. Admins only. */
export async function POST(request: Request) {
  const { refused, user } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = await readJson<{ email: string; role?: "member" | "admin" }>(request, SITE_INVITE, "Enter a full email address");
  if (body instanceof Response) return body;
  if (!(await invite(body.email, body.role ?? "member", user!.id))) return Response.json({ error: "That person already has an account" }, { status: 409 });
  const emailed = await sendMail({
    to: body.email,
    subject: "You're invited to the Map Editor",
    ...renderEmail({
      heading: "You're invited",
      intro: `${user!.name} invited you to the Map Editor. Create your account with this email address: ${body.email}`,
      button: { label: "Create your account", url: new URL("/sign-up", process.env.BETTER_AUTH_URL).toString() },
      note: "If you weren't expecting this, you can ignore it.",
    }),
  });
  return Response.json({ emailed }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { refused } = await gate(request, { admin: true });
  if (refused) return refused;
  const body = await readJson<{ email: string }>(request, MEMBER_EMAIL, "No such invitation");
  if (body instanceof Response) return body;
  await removeInvite(body.email);
  return Response.json({ ok: true });
}
