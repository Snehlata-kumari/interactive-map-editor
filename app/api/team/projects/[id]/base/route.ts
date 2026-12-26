import type { ContractProject } from "@/contract/schema.ts";
import { isContractProject } from "@/lib/contract-adapter";
import { gate } from "@/lib/server/gate";
import { addBase, findBase } from "@/lib/server/team-drafts";
import { findProject } from "@/lib/server/team-projects";

type Context = { params: Promise<{ id: string }> };
const refuse = (error: string, status: number) => Response.json({ error, code: status }, { status });

/** The full template data behind a project (Project.baseId).
 *  GET ?id= → it; POST (the data) → { baseId }, when a backup is imported. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) return found;
  const base = await findBase(id, new URL(request.url).searchParams.get("id") ?? "");
  return base ? Response.json(base, { headers: { "Cache-Control": "private, max-age=3600" } }) : refuse("No such data", 404);
}

export async function POST(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "edit");
  if (found instanceof Response) return found;
  if (!request.headers.get("content-type")?.startsWith("application/json")) return refuse("Send JSON", 415);
  const base: unknown = await request.json().catch(() => null);
  if (!isContractProject(base)) return refuse("That isn't a project", 400);
  return Response.json({ baseId: await addBase(id, base as ContractProject) }, { status: 201 });
}
