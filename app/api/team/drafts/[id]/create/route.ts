import { record } from "@/lib/server/activity";
import { gate } from "@/lib/server/gate";
import { findDraft, makeTeamProject } from "@/lib/server/team-drafts";
import { loadTemplate } from "@/lib/templates/registry";

/** Makes the server project from a draft: POST → { slug (its id), notes, updated }
 *  (201), or { errors } (422) while the draft isn't complete. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const draft = await findDraft(user!.id, (await params).id);
  if (!draft) return Response.json({ error: "No such draft" }, { status: 404 });
  if (draft.made) return Response.json({ error: "The project has already been made from this draft" }, { status: 409 });
  const template = await loadTemplate(draft.template.id);
  if (!template) return Response.json({ error: `The template "${draft.template.id}" is gone` }, { status: 404 });
  const made = await makeTeamProject(template, draft, user!.id);
  if ("errors" in made) return Response.json({ errors: made.errors }, { status: 422 });
  if ("conflict" in made) return Response.json({ error: "This draft changed while the project was being made. Reload and try again." }, { status: 412 });
  await record(user!, "created", made.slug, { detail: `From the template “${template.name}”` });
  return Response.json(made, { status: 201 });
}
