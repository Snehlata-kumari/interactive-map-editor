import { loadTemplates } from "@/lib/templates/registry";
import { gate } from "@/lib/server/gate";

/**
 * GET /api/templates — the project templates (templates/<id>/template.json,
 * this repo's own; lib/templates/registry.ts), valid ones only, sorted by
 * name. Read-only, also hosted. The editor's template panels read it.
 */
export async function GET(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  return Response.json(await loadTemplates(), { headers: { "Cache-Control": "no-store" } });
}
