import { gate } from "@/lib/server/gate";
import { projectFor } from "@/lib/server/publish-request";
import { versions } from "@/lib/server/team-publish";

/** Every version that was published, newest first. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "view");
  return id instanceof Response ? id : Response.json({ versions: await versions(id) }, { headers: { "Cache-Control": "no-store" } });
}
