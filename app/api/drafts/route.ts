import { emptyDraft } from "@/lib/draft";
import { draftStore } from "@/lib/store/draft-store";
import { loadTemplate } from "@/lib/templates/registry";
import { gate } from "@/lib/server/gate";

/**
 * Drafts of new projects (lib/draft.ts, data/drafts/). Dev only.
 *
 * GET                       → the drafts, newest first
 * POST { template, name? }  → a new, empty draft on that registered template (name: the project's name field)
 */
const devOnly = () =>
  process.env.NODE_ENV !== "development" ? Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 }) : null;

export async function GET(request: Request) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  return devOnly() ?? Response.json({ drafts: await draftStore.list() });
}

export async function POST(request: Request) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  const { template: id, name } = (await request.json()) as { template?: string; name?: string };
  const template = id ? await loadTemplate(id, { registered: true }) : undefined;
  if (!template) return Response.json({ error: `No registered template "${id}"` }, { status: 404 });
  const draft = emptyDraft(template, draftStore.newId());
  const nameField = template.project?.find((f) => f.target === "name");
  if (nameField && name?.trim()) draft.values[nameField.id] = name.trim();
  draft.updated = await draftStore.save(draft);
  return Response.json(draft, { status: 201 });
}
