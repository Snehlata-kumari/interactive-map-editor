import "server-only";
import type { ContractProject } from "@/contract/schema.ts";
import { applyUnitData, type UnitValues } from "@/lib/unit-data";
import { db } from "./db";

/** A server project's unit data in the database. Callers check access first. */
export type Source = "manual" | "sheet" | "api";
export interface StoredUnit {
  id: string;
  status: string | null;
  price: number | null;
  area: number | null;
  extra: Record<string, string> | null;
  source: Source;
  updatedAt: string;
  by: string | null;
}

export async function storedUnits(projectId: string): Promise<StoredUnit[]> {
  const { rows } = await db()!.query<StoredUnit>(
    `SELECT d.hotspot_id AS id, d.status, d.price, d.area, d.extra, d.source, d.updated_at AS "updatedAt", u.name AS by
       FROM unit_data d LEFT JOIN "user" u ON u.id = d.updated_by WHERE d.project_id = $1`,
    [projectId],
  );
  return rows;
}

export async function withUnitData(projectId: string, document: ContractProject): Promise<ContractProject> {
  return applyUnitData(document, new Map((await storedUnits(projectId)).map((u) => [u.id, u])));
}

/**
 * Changes the named fields of those units; a field left out stays, null puts it
 * back to "as published". All or none.
 */
export async function setUnits(projectId: string, units: ({ id: string } & UnitValues)[], source: Source, by: string | null): Promise<void> {
  if (!units.length) return;
  const client = await db()!.connect();
  try {
    await client.query("BEGIN");
    // Locks the project: two changes to one unit can't overwrite each other's fields.
    await client.query("UPDATE projects SET units_rev = units_rev + 1 WHERE id = $1", [projectId]);
    for (const { id, ...change } of units) {
      const { rows } = await client.query<UnitValues>("SELECT status, price, area, extra FROM unit_data WHERE project_id = $1 AND hotspot_id = $2", [projectId, id]);
      const next: UnitValues = { ...rows[0], ...Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined)) };
      const extra = next.extra && Object.keys(next.extra).length ? JSON.stringify(next.extra) : null;
      if (!next.status && next.price == null && next.area == null && !extra) {
        await client.query("DELETE FROM unit_data WHERE project_id = $1 AND hotspot_id = $2", [projectId, id]);
        continue;
      }
      await client.query(
        `INSERT INTO unit_data (project_id, hotspot_id, status, price, area, extra, source, updated_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (project_id, hotspot_id) DO UPDATE SET status = $3, price = $4, area = $5, extra = $6, source = $7, updated_by = $8, updated_at = now()`,
        [projectId, id, next.status || null, next.price ?? null, next.area ?? null, extra, source, by],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
