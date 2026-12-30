import { readJson } from "@/lib/request-input";
import { DRAFT } from "@/lib/request-schemas";
import type { Draft } from "@/lib/draft";
import { DraftConflict, draftStore } from "@/lib/store/draft-store";
import { etag, fromEtag } from "@/lib/store/project-store";
import { gate } from "@/lib/server/gate";

/**
 * One draft. Dev only.
 * GET → the draft (ETag = its `updated`)
 * PUT → save it (If-Match: the `updated` it was loaded with; 412 if it changed since)
 * DELETE → the draft and its uploads
 */
type Ctx = { params: Promise<{ id: string }> };
const devOnly = () =>
  process.env.NODE_ENV !== "development" ? Response.json({ error: "New projects are made in `npm run dev`" }, { status: 403 }) : null;

export async function GET(request: Request, { params }: Ctx) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  const draft = await draftStore.get((await params).id);
  if (!draft) return Response.json({ error: "No such draft" }, { status: 404 });
  return Response.json(draft, { headers: { ETag: etag(draft.updated) } });
}

export async function PUT(request: Request, { params }: Ctx) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  const { id } = await params;
  const draft = await readJson<Draft>(request, DRAFT, "That isn't a draft");
  if (draft instanceof Response) return draft;
  if (draft.id !== id) return Response.json({ error: "Draft id doesn't match the URL" }, { status: 400 });
  if (!(await draftStore.get(id))) return Response.json({ error: "No such draft" }, { status: 404 });
  try {
    const updated = await draftStore.save(draft, fromEtag(request.headers.get("If-Match")));
    return Response.json({ ok: true, updated }, { headers: { ETag: etag(updated) } });
  } catch (e) {
    if (e instanceof DraftConflict)
      return Response.json({ error: "This draft was saved in another tab since you opened it. Reload to get that version." }, { status: 412 });
    throw e;
  }
}

export async function DELETE(request: Request, { params }: Ctx) {
  const { refused: denied } = await gate(request);
  if (denied) return denied;
  const refused = devOnly();
  if (refused) return refused;
  await draftStore.remove((await params).id);
  return Response.json({ ok: true });
}
