import { record } from "@/lib/server/activity";
import { readJson } from "@/lib/request-input";
import { NEW_TEAM_PROJECT } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { createProject, listProjects } from "@/lib/server/team-projects";

/** GET → { projects } the signed-in person can open (deleted ones too, if theirs to restore). */
export async function GET(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  return Response.json({ projects: await listProjects(user!) }, { headers: { "Cache-Control": "no-store" } });
}

/** POST { title } → { id }: a new, empty project owned by the signed-in person. */
export async function POST(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const asked = await readJson<{ title: string }>(request, NEW_TEAM_PROJECT, "Give the project a name");
  if (asked instanceof Response) return asked;
  const id = await createProject(user!, asked.title.trim());
  await record(user!, "created", id);
  return Response.json({ id }, { status: 201 });
}
