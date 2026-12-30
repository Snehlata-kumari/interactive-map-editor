import { accountsConfigured } from "@/lib/server/access";
import { gate } from "@/lib/server/gate";

/** GET → { accounts, user }: whether this site has sign-in, and who is signed in. */
export async function GET(request: Request) {
  const { refused, user } = await gate(request);
  if (refused) return refused;
  return Response.json({ accounts: accountsConfigured(process.env), user }, { headers: { "Cache-Control": "no-store" } });
}
