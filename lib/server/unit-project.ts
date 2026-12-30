import "server-only";
import type { ContractProject } from "@/contract/schema.ts";
import { listUnits, statusOptions, type UnitValues } from "@/lib/unit-data";
import type { Project } from "@/lib/types";
import { db } from "./db";
import { forApplication } from "./team-publish";
import { storedUnits, type StoredUnit } from "./team-units";
import { unitsApiOf } from "./units-sync";

/** What unit data is laid over: the published version, else the saved draft. */
export async function unitProject(projectId: string): Promise<ContractProject | null> {
  const { rows } = await db()!.query<{ data: Project; document: ContractProject | null }>(
    `SELECT p.data, v.document FROM projects p LEFT JOIN project_versions v ON v.id = p.published_version_id
      WHERE p.id = $1 AND p.deleted_at IS NULL`,
    [projectId],
  );
  const row = rows[0];
  // "draft": file addresses aren't needed here, only the units.
  return row ? (row.document ?? (await forApplication(projectId, "draft", row.data)).document) : null;
}

export interface UnitRow {
  id: string;
  label: string;
  scene: string;
  /** What the project itself says. */
  published: { status?: string; price?: number; area?: number };
  /** What was set over it, if anything. */
  set: StoredUnit | null;
}
export interface UnitsState {
  units: UnitRow[];
  statuses: string[];
  /** The client's API the project is connected to. */
  api: string | null;
}

export async function unitsState(projectId: string): Promise<UnitsState | null> {
  const project = await unitProject(projectId);
  if (!project) return null;
  const stored = new Map((await storedUnits(projectId)).map((u) => [u.id, u]));
  return {
    units: listUnits(project).map(({ id, label, scene, ...published }) => ({ id, label, scene, published, set: stored.get(id) ?? null })),
    statuses: statusOptions(project).map((s) => s.label),
    api: unitsApiOf(project) ?? null,
  };
}

/** The ids among these that no outline of the project has. */
export async function unknownUnits(projectId: string, units: ({ id: string } & UnitValues)[]): Promise<string[] | null> {
  const project = await unitProject(projectId);
  if (!project) return null;
  const known = new Set(project.scenes.flatMap((s) => (s.hotspots ?? []).flatMap((h) => [h.id, h.unitRef ?? h.id])));
  return units.map((u) => u.id).filter((id) => !known.has(id));
}
