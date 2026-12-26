import "server-only";
import { db } from "./db";
import { emptyTrash } from "./team-projects";

/** The daily cleanup (app/api/cron/cleanup): what nothing else removes in time. */
const ACTIVITY_DAYS = 365;
const MADE_DRAFT_DAYS = 30;

export async function cleanup(): Promise<Record<string, number>> {
  const pool = db()!;
  const remove = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rowCount ?? 0;
  return {
    projects: await emptyTrash(),
    previewLinks: await remove("DELETE FROM preview_links WHERE expires_at <= now()"),
    sessions: await remove('DELETE FROM session WHERE "expiresAt" <= now()'),
    signInTokens: await remove('DELETE FROM verification WHERE "expiresAt" <= now()'),
    rateLimits: await remove("DELETE FROM tool_limits WHERE until <= now()"),
    // Their files moved to the project when it was made.
    drafts: await remove("DELETE FROM drafts WHERE data->'made' IS NOT NULL AND updated_at < now() - make_interval(days => $1)", [MADE_DRAFT_DAYS]),
    activity: await remove("DELETE FROM activity WHERE at < now() - make_interval(days => $1)", [ACTIVITY_DAYS]),
  };
}
