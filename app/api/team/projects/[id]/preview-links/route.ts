import { record } from "@/lib/server/activity";
import { gate } from "@/lib/server/gate";
import { projectFor, pocUrl, refuse, stateOf } from "@/lib/server/publish-request";
import { createPreview, removePreviews } from "@/lib/server/team-publish";

type Context = { params: Promise<{ id: string }> };

/** POST → { url, address }: a private link to the saved draft, shown once.
 *  DELETE stops every preview link of the project. */
export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const poc = pocUrl();
  if (!poc) return refuse({ status: 503, error: "The application's address isn't set (POC_URL)" });
  const link = await createPreview(id, user!.id);
  await record(user!, "made a preview link", id);
  return Response.json({ url: `${poc}/preview/${link}`, address: `/api/projects/${link}?format=contract` }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  await removePreviews(id);
  await record(user!, "stopped the preview links", id);
  return stateOf(id);
}
