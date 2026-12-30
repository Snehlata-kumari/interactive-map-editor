import "server-only";
import { db } from "./db";

/** Who did what (Projects → Activity). Kept a year (cleanup.ts), also after the project is gone. */
export interface Entry {
  id: string;
  at: string;
  by: string;
  projectId: string | null;
  project: string | null;
  action: string;
  detail: string | null;
}

/** The same person doing the same repeated thing within this long is one entry. */
const REPEAT_MINUTES = 10;

/**
 * Records an action. Never fails the request it belongs to. `repeats`: things
 * done many times in a row (saving), kept once per REPEAT_MINUTES.
 */
export async function record(
  by: { id?: string; name: string },
  action: string,
  project: string | null,
  { detail, repeats }: { detail?: string; repeats?: boolean } = {},
): Promise<void> {
  try {
    await db()!.query(
      `INSERT INTO activity (user_id, user_name, project_id, project_title, action, detail)
       SELECT $1::text, $2::text, $3::text, (SELECT title FROM projects WHERE id = $3), $4::text, $5::text
        WHERE NOT $6::boolean OR NOT EXISTS (
          SELECT 1 FROM activity WHERE project_id = $3 AND action = $4 AND user_id IS NOT DISTINCT FROM $1 AND at > now() - make_interval(mins => $7))`,
      [by.id ?? null, by.name.slice(0, 200), project, action, detail?.slice(0, 300) ?? null, !!repeats, REPEAT_MINUTES],
    );
  } catch (e) {
    console.error("[activity]", (e as Error).message);
  }
}

const COLUMNS = 'id, at, user_name AS by, project_id AS "projectId", project_title AS project, action, detail';

/** Newest first: one project's, or (admins) everything. Callers check access. */
export async function activity(projectId: string | null, limit = 200): Promise<Entry[]> {
  const { rows } = await db()!.query<Entry>(`SELECT ${COLUMNS} FROM activity WHERE $1::text IS NULL OR project_id = $1 ORDER BY at DESC, id DESC LIMIT $2`, [projectId, limit]);
  return rows;
}
