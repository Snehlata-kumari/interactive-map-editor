import { serveAsset } from "@/lib/server/asset-store";
import { gate } from "@/lib/server/gate";
import { findAsset } from "@/lib/server/team-assets";
import { findDraft } from "@/lib/server/team-drafts";
import { findProject } from "@/lib/server/team-projects";

/** A project's uploaded file, for the people the project is shared with. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const asset = await findAsset((await params).id);
  const none = () => Response.json({ error: "No such file", code: 404 }, { status: 404 });
  if (!asset) return none();
  // A draft's files are only its owner's; a project's, anyone's it is shared with.
  const allowed = asset.draftId ? !!(await findDraft(user!.id, asset.draftId)) : !((await findProject(user!, asset.projectId!, "view")) instanceof Response);
  if (!allowed) return none();
  const headers = {
    "Content-Type": asset.type,
    "Accept-Ranges": "bytes",
    // Never changes under one id; private because access is per person.
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    // An SVG opened on its own must not run script as this site.
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  };
  return (await serveAsset(asset.path, headers, request.headers.get("range"))) ?? none();
}
