import { readJson } from "@/lib/request-input";
import { PROJECT_ACTION, type ProjectAction } from "@/lib/request-schemas";
import { fileStore } from "@/lib/store/file-store";
import { OPEN_PROJECT, projectSlug } from "@/lib/store/project-store";
import type { Project } from "@/lib/types";
import { gate } from "@/lib/server/gate";

/**
 * Several projects, one open at a time: the open one is data/project.json
 * (what the viewer and editor use); the others wait in data/projects/
 * (`<name>/project.json`, or `<name>.json` as before). Storage: lib/store/.
 *
 * GET                               → the waiting projects
 * GET ?name=<name>                  → one of them (read-only, also hosted)
 * POST { action: "new", title }     → file the open project away, start an empty one
 * POST { action: "open", name }     → file the open project away, open that one
 * POST { action: "delete", name }   → delete a waiting project (its file or folder;
 *                                      files in public/ stay). Never the open one.
 * Dev only for the POSTs, like Save.
 */

/** Copies the open project, as stored, into data/projects (an empty one is just dropped). */
async function fileAwayCurrent() {
  const current = await fileStore.get(OPEN_PROJECT);
  if (!current?.project.scenes.length) return null;
  return fileStore.copy(OPEN_PROJECT, current.project.title);
}

export async function GET(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  // ?name=<name> → that waiting project itself (the hosted editor copies them into the browser)
  const name = new URL(request.url).searchParams.get("name");
  if (name) {
    const stored = name === OPEN_PROJECT ? null : await fileStore.get(projectSlug(name));
    if (!stored) return Response.json({ error: `No project "${name}"` }, { status: 404 });
    return Response.json(stored.project);
  }
  return Response.json({ projects: await fileStore.list() });
}

export async function POST(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Switching projects is only available in `npm run dev`" }, { status: 403 });
  }
  const body = await readJson<ProjectAction>(request, PROJECT_ACTION, "Unknown action");
  if (body instanceof Response) return body;

  if (body.action === "delete") {
    const id = projectSlug(body.name);
    if (id === OPEN_PROJECT) return Response.json({ error: "The open project can't be deleted: open another one first" }, { status: 400 });
    if (!(await fileStore.get(id))) return Response.json({ error: `No project "${body.name}"` }, { status: 404 });
    await fileStore.remove(id);
    return Response.json({ ok: true });
  }

  if (body.action === "open") {
    const id = projectSlug(body.name);
    const next = id === OPEN_PROJECT ? null : await fileStore.get(id);
    if (!next) return Response.json({ error: `No project "${body.name}"` }, { status: 404 });
    // Nothing is lost if this stops half way: the opened project is removed
    // from the waiting list only after it has become data/project.json.
    const filed = await fileAwayCurrent();
    await fileStore.copy(id, OPEN_PROJECT); // as stored: a POC project stays in its own format
    await fileStore.remove(id);
    return Response.json({ ok: true, filed });
  }

  const current = await fileStore.get(OPEN_PROJECT);
  const filed = await fileAwayCurrent();
  const fresh: Project = { title: body.title?.trim() || "New project", startScene: "", categories: [], scenes: [], style: current?.project.style };
  await fileStore.save(OPEN_PROJECT, fresh);
  return Response.json({ ok: true, filed });
}
