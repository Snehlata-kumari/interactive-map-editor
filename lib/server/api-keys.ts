import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "./db";

/**
 * A project's keys for a client's own system to read and change unit data
 * (app/api/client). Only a hash is kept. Callers check access first.
 */
export interface ApiKey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  by: string | null;
}

export const MAX_KEYS = 10;
const PREFIX = "mek_";
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export async function apiKeys(projectId: string): Promise<ApiKey[]> {
  const { rows } = await db()!.query<ApiKey>(
    `SELECT k.id, k.name, k.created_at AS "createdAt", k.last_used_at AS "lastUsedAt", u.name AS by
       FROM api_keys k LEFT JOIN "user" u ON u.id = k.created_by WHERE k.project_id = $1 ORDER BY k.created_at`,
    [projectId],
  );
  return rows;
}

/** The new key, shown this once; null when the project has MAX_KEYS. */
export async function createApiKey(projectId: string, name: string, by: string): Promise<string | null> {
  const key = PREFIX + randomBytes(24).toString("base64url");
  const { rowCount } = await db()!.query(
    `INSERT INTO api_keys (id, project_id, name, key_hash, created_by)
     SELECT $1, $2, $3, $4, $5 WHERE (SELECT COUNT(*) FROM api_keys WHERE project_id = $2) < $6`,
    [randomUUID(), projectId, name, hash(key), by, MAX_KEYS],
  );
  return rowCount ? key : null;
}

export async function removeApiKey(projectId: string, id: string): Promise<boolean> {
  return !!(await db()!.query("DELETE FROM api_keys WHERE project_id = $1 AND id = $2", [projectId, id])).rowCount;
}

/**
 * The key a request carries (`Authorization: Bearer <key>`), if it is one of
 * this project's and the project isn't deleted; otherwise 401.
 */
export async function apiKeyFor(request: Request, projectId: string): Promise<{ id: string; name: string } | Response> {
  const key = /^Bearer\s+(mek_[\w-]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const found =
    key && db()
      ? (
          await db()!.query<{ id: string; name: string }>(
            `UPDATE api_keys k SET last_used_at = now() FROM projects p
              WHERE k.key_hash = $1 AND k.project_id = $2 AND p.id = k.project_id AND p.deleted_at IS NULL RETURNING k.id, k.name`,
            [hash(key), projectId],
          )
        ).rows[0]
      : undefined;
  return found ?? Response.json({ error: "That API key isn't valid for this project", code: 401 }, { status: 401 });
}
