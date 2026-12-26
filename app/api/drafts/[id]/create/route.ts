import { draftStore } from "@/lib/store/draft-store";
import { makeProject } from "@/lib/store/project-create";
import { loadTemplate } from "@/lib/templates/registry";
import { gate } from "@/lib/server/gate";

/**
 * Makes the project from a draft (lib/store/project-create.ts): POST →
 * { slug, notes, updated } (201), or { errors } (422) when the draft isn't complete
 * or the result fails the contract. The new project waits in data/projects/
 * like any other; the form then offers to open it. Dev only.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") return Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 });
  const draft = await draftStore.get((await params).id);
  if (!draft) return Response.json({ error: "No such draft" }, { status: 404 });
  if (draft.made) return Response.json({ error: `Already made as "${draft.made.slug}"` }, { status: 409 });
  const template = await loadTemplate(draft.template.id);
  if (!template) return Response.json({ error: `The template "${draft.template.id}" is gone` }, { status: 404 });
  const made = await makeProject(template, draft);
  if (!made.ok) return Response.json({ errors: made.errors }, { status: 422 });
  const latest = (await draftStore.get(draft.id)) ?? draft;
  const updated = await draftStore.save({ ...latest, made: { slug: made.slug, at: new Date().toISOString() } }, latest.updated);
  // `updated`: the draft's new version, for the form's next save.
  return Response.json({ slug: made.slug, notes: made.notes, updated }, { status: 201 });
}
