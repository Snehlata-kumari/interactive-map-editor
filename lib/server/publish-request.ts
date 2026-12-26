import "server-only";
import type { SignedIn } from "./access";
import { publishState, type Refusal } from "./team-publish";
import { findProject } from "./team-projects";

/** What the publishing routes share. */
export const refuse = ({ status, error }: Refusal) => Response.json({ error, code: status }, { status });

/** The project's id when this person may do `action` with it; otherwise the refusal. Routes call gate() first. */
export async function projectFor(user: SignedIn, params: Promise<{ id: string }>, action: "view" | "edit"): Promise<string | Response> {
  const { id } = await params;
  const found = await findProject(user, id, action);
  return found instanceof Response ? found : id;
}

export const pocUrl = () => process.env.POC_URL?.trim().replace(/\/$/, "") || null;

/** The answer after anything that changes what is published. */
export async function stateOf(projectId: string): Promise<Response> {
  const state = await publishState(projectId);
  if (!state) return refuse({ status: 404, error: "No such project" });
  const poc = pocUrl();
  return Response.json(
    { ...state, address: state.slug ? `/api/projects/${state.slug}?format=contract` : null, url: poc && state.live ? `${poc}/preview/${state.slug}` : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
