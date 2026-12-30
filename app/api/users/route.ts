import { gate } from "@/lib/server/gate";
import { people } from "@/lib/server/users";

/** GET → { users, invites }. Admins only. */
export async function GET(request: Request) {
  const { refused } = await gate(request, { admin: true });
  if (refused) return refused;
  return Response.json(await people(), { headers: { "Cache-Control": "no-store" } });
}
