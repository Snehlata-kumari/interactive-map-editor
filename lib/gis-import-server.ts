/** "Import from GIS files" into a shared project: built as the browser editor
 *  builds it (gis-import.ts), then moved to the server. */
import { deleteProject } from "./browser-store";
import { importInBrowser, type GisFiles, type GisImportResult } from "./gis-import";
import { copyBrowserProject } from "./team-copy";

export async function importToServer(files: GisFiles, uploads: "site" | "blob", onStep: (step: string) => void): Promise<GisImportResult> {
  const made = await importInBrowser(files, onStep);
  if ("error" in made) return made;
  onStep("Saving on the server…");
  let id: string;
  try {
    ({ id } = await copyBrowserProject(made.name, uploads));
  } catch (e) {
    // A long import isn't thrown away: it can be copied from there.
    return { error: `${(e as Error).message}. The import is kept in this browser: copy it with Find projects` };
  }
  await deleteProject(made.name);
  return { ...made, name: id };
}
