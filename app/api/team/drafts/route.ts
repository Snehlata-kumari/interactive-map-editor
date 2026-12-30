import { randomBytes } from "node:crypto";
import { emptyDraft } from "@/lib/draft";
import { readJson } from "@/lib/request-input";
import { NEW_DRAFT, type NewDraft } from "@/lib/request-schemas";
import { gate } from "@/lib/server/gate";
import { insertDraft, listDrafts } from "@/lib/server/team-drafts";
import { loadTemplate } from "@/lib/templates/registry";

/** Drafts of new server projects (lib/draft.ts): the signed-in person's own.
 *  GET → { drafts }; POST { template, name? } → a new, empty draft. */
export async function GET(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  return Response.json({ drafts: await listDrafts(user!.id) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const body = await readJson<NewDraft>(request, NEW_DRAFT, "Choose a template");
  if (body instanceof Response) return body;
  const template = await loadTemplate(body.template, { registered: true });
  if (!template) return Response.json({ error: `No registered template "${body.template}"` }, { status: 404 });
  const draft = emptyDraft(template, `draft-${randomBytes(8).toString("hex")}`);
  const nameField = template.project?.find((f) => f.target === "name");
  if (nameField && body.name?.trim()) draft.values[nameField.id] = body.name.trim();
  return Response.json(await insertDraft(user!.id, draft), { status: 201 });
}
