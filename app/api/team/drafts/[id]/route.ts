import type { Draft } from "@/lib/draft";
import { readJson } from "@/lib/request-input";
import { DRAFT } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { findDraft, removeDraft, saveDraft } from "@/lib/server/team-drafts";
import { etag, fromEtag } from "@/lib/store/project-store";

type Context = { params: Promise<{ id: string }> };
const none = () => Response.json({ error: "No such draft", code: 404 }, { status: 404 });

/** GET → the draft (ETag = its `updated`); PUT saves it (If-Match; 412 if it
 *  changed since); DELETE removes it and its uploads. Only its owner. */
export async function GET(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const draft = await findDraft(user!.id, (await params).id);
  return draft ? Response.json(draft, { headers: { ETag: etag(draft.updated), "Cache-Control": "no-store" } }) : none();
}

export async function PUT(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const draft = await readJson<Draft>(request, DRAFT, "That isn't a draft");
  if (draft instanceof Response) return draft;
  if (draft.id !== id) return Response.json({ error: "Draft id doesn't match the URL" }, { status: 400 });
  if (!(await findDraft(user!.id, id))) return none();
  const updated = await saveDraft(user!.id, draft, fromEtag(request.headers.get("If-Match")) ?? "");
  if (!updated) return Response.json({ error: "This draft was saved in another tab since you opened it. Reload to get that version." }, { status: 412 });
  return Response.json({ ok: true, updated }, { headers: { ETag: etag(updated) } });
}

export async function DELETE(request: Request, { params }: Context) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  await removeDraft(user!.id, (await params).id);
  return Response.json({ ok: true });
}
