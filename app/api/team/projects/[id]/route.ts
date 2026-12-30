import { record } from "@/lib/server/activity";
import { readJson } from "@/lib/request-input";
import { RESTORE } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { projectFrom } from "@/lib/server/project-body";
import { deleteForGood, findProject, restoreProject, saveProject, trashProject } from "@/lib/server/team-projects";
import { etag, fromEtag } from "@/lib/store/project-store";

type Context = { params: Promise<{ id: string }> };

/** GET → the project (its version in ETag). Anyone it is shared with. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const found = await findProject(user!, (await params).id, "view");
  if (found instanceof Response) return found;
  return Response.json(found.data, { headers: { ETag: etag(String(found.version)), "Cache-Control": "no-store" } });
}

/** PUT (gzipped project, If-Match) → { version }; 412 when saved elsewhere since. */
export async function PUT(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "edit");
  if (found instanceof Response) return found;
  const project = await projectFrom(request);
  if (project instanceof Response) return project;
  const version = await saveProject(id, project, Number(fromEtag(request.headers.get("if-match"))) || 0, user!.id);
  if (version === null) return Response.json({ error: "The project was saved elsewhere since you opened it", code: 412 }, { status: 412 });
  await record(user!, "saved", id, { repeats: true });
  return Response.json({ version: String(version) });
}

/** DELETE → into the trash; with ?forever=1, a trashed one is removed with its files. */
export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const forever = new URL(request.url).searchParams.get("forever") === "1";
  const found = await findProject(user!, id, "manage", forever);
  if (found instanceof Response) return found;
  // Before it goes: the entry takes its title from the project.
  await record(user!, forever ? "deleted for good" : "deleted", id);
  await (forever ? deleteForGood(id) : trashProject(id));
  return Response.json({ ok: true });
}

/** PATCH { restore: true } → out of the trash. */
export async function PATCH(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const asked = await readJson(request, RESTORE);
  if (asked instanceof Response) return asked;
  const found = await findProject(user!, id, "manage", true);
  if (found instanceof Response) return found;
  await restoreProject(id);
  await record(user!, "restored", id);
  return Response.json({ ok: true });
}
