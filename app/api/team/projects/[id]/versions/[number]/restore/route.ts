import { record } from "@/lib/server/activity";
import { gate } from "@/lib/server/gate";
import { projectFor, refuse, stateOf } from "@/lib/server/publish-request";
import { restoreVersion } from "@/lib/server/team-publish";

/** Makes an earlier version the one visitors get. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; number: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const id = await projectFor(user!, params, "edit");
  if (id instanceof Response) return id;
  const { number } = await params;
  if (!/^[1-9]\d{0,8}$/.test(number)) return refuse({ status: 404, error: "No such version" });
  try {
    const refused = await restoreVersion(id, Number(number));
    if (refused) return refuse(refused);
    await record(user!, "made an earlier version live", id, { detail: `Version ${number}` });
    return stateOf(id);
  } catch (e) {
    console.error("[restore-version]", e);
    return refuse({ status: 502, error: "Restoring failed. Try again" });
  }
}
