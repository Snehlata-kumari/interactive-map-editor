import { record } from "@/lib/server/activity";
import { tooMany } from "@/lib/server/limits";
import { readJson } from "@/lib/request-input";
import { PUBLISH_PROJECT } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse, stateOf } from "@/lib/server/publish-request";
import { publish, unpublishProject } from "@/lib/server/team-publish";

type Context = { params: Promise<{ id: string }> };

/** GET → what is published; POST { note?, slug? } publishes the saved draft as a
 *  new version; DELETE stops showing it to visitors. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "view");
  return id instanceof Response ? id : stateOf(id);
}

export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const asked = await readJson<{ note?: string; slug?: string }>(request, PUBLISH_PROJECT);
  if (asked instanceof Response) return asked;
  const limited = await tooMany("publish", user!.id);
  if (limited) return limited;
  try {
    const refused = await publish(id, user!.id, asked);
    if (refused) return refuse(refused);
    await record(user!, "published", id, { detail: asked.note?.trim() });
    return stateOf(id);
  } catch (e) {
    console.error("[publish]", e);
    return refuse({ status: 502, error: "Publishing failed. Try again" });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  await unpublishProject(id);
  await record(user!, "unpublished", id);
  return stateOf(id);
}
