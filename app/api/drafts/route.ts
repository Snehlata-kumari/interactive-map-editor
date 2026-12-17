import { emptyDraft } from "@/lib/draft";
import { draftStore } from "@/lib/store/draft-store";
import { loadTemplate } from "@/lib/templates/registry";

/**
 * Drafts of new projects (lib/draft.ts, data/drafts/). Dev only.
 *
 * GET                       → the drafts, newest first
 * POST { template }         → a new, empty draft on that registered template
 */
const devOnly = () =>
  process.env.NODE_ENV !== "development" ? Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 }) : null;

export async function GET() {
  return devOnly() ?? Response.json({ drafts: await draftStore.list() });
}

export async function POST(request: Request) {
  const refused = devOnly();
  if (refused) return refused;
  const { template: id } = (await request.json()) as { template?: string };
  const template = id ? await loadTemplate(id, { registered: true }) : undefined;
  if (!template) return Response.json({ error: `No registered template "${id}"` }, { status: 404 });
  const draft = emptyDraft(template, draftStore.newId());
  draft.updated = await draftStore.save(draft);
  return Response.json(draft, { status: 201 });
}
