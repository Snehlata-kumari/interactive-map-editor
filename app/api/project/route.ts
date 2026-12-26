import { readJson } from "@/lib/request-input";
import { PROJECT } from "@/lib/request-schemas";
import { fileStore } from "@/lib/store/file-store";
import { etag, fromEtag, OPEN_PROJECT, VersionConflict } from "@/lib/store/project-store";
import type { Project } from "@/lib/types";
import { gate } from "@/lib/server/gate";

/** The project as JSON, for client components (useProject / InteractiveMapClient)
 *  and anything outside this app. Read per request, so editor saves show up.
 *  Its ETag is the version a save must name (see lib/store/project-store.ts). */
export async function GET() {
  const stored = await fileStore.get(OPEN_PROJECT);
  if (!stored) return Response.json({ error: "No data/project.json" }, { status: 404 });
  return Response.json(stored.project, { headers: { ETag: etag(stored.version) } });
}

/** Editor "Save": overwrites data/project.json. Dev only. With `If-Match:
 *  <version>` it is refused (412) when the file changed since that version,
 *  so a stale tab can't write old data back. */
export async function PUT(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Saving is only available in `npm run dev`" }, { status: 403 });
  }
  const project = await readJson<Project>(request, PROJECT, "Not a project file");
  if (project instanceof Response) return project;
  try {
    const version = await fileStore.save(OPEN_PROJECT, project, fromEtag(request.headers.get("If-Match")));
    return Response.json({ ok: true, version }, { headers: { ETag: etag(version) } });
  } catch (e) {
    if (!(e instanceof VersionConflict)) throw e;
    return Response.json(
      { error: "This project was changed elsewhere since you opened it (another tab, a script, or a project switch)", version: e.current },
      { status: 412, headers: { ETag: etag(e.current) } },
    );
  }
}
