import { z } from "zod";
import { gate } from "@/lib/server/gate";
import { createProject, listProjects } from "@/lib/server/team-projects";

/** GET → { projects } the signed-in person can open (deleted ones too, if theirs to restore). */
export async function GET(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  return Response.json({ projects: await listProjects(user!) }, { headers: { "Cache-Control": "no-store" } });
}

const body = z.object({ title: z.string().trim().min(1).max(200) });

/** POST { title } → { id }: a new, empty project owned by the signed-in person. */
export async function POST(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const asked = body.safeParse(await request.json().catch(() => null));
  if (!asked.success) return Response.json({ error: "Give the project a name", code: 400 }, { status: 400 });
  return Response.json({ id: await createProject(user!, asked.data.title) }, { status: 201 });
}
