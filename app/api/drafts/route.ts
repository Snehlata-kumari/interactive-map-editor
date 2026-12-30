import { readJson } from "@/lib/request-input";
import { NEW_DRAFT, type NewDraft } from "@/lib/request-schemas";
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
  const body = await readJson<NewDraft>(request, NEW_DRAFT, "Choose a template");
  if (body instanceof Response) return body;
  const { template: id, name } = body;
  const template = await loadTemplate(id, { registered: true });
  if (!template) return Response.json({ error: `No registered template "${id}"` }, { status: 404 });
  const draft = emptyDraft(template, draftStore.newId());
  const nameField = template.project?.find((f) => f.target === "name");
  if (nameField && name?.trim()) draft.values[nameField.id] = name.trim();
  draft.updated = await draftStore.save(draft);
  return Response.json(draft, { status: 201 });
}
