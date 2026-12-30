import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";

/** The record of a project's uploaded files; the bytes are in asset-store. */
export const newAssetPath = (projectId: string, extension: string) => `assets/${projectId}/${randomUUID()}.${extension}`;

/** `owner`: the project's id, or { draft } while the project isn't made yet. */
export async function recordAsset(owner: string | { draft: string }, asset: { path: string; type: string; bytes: number }, by: string): Promise<string> {
  const id = randomUUID();
  const [projectId, draftId] = typeof owner === "string" ? [owner, null] : [null, owner.draft];
  await db()!.query("INSERT INTO assets (id, project_id, draft_id, path, type, bytes, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)", [id, projectId, draftId, asset.path, asset.type, asset.bytes, by]);
  return `/api/assets/${id}`;
}

export async function findAsset(id: string) {
  const { rows } = await db()!.query<{ projectId: string | null; draftId: string | null; path: string; type: string }>('SELECT project_id AS "projectId", draft_id AS "draftId", path, type FROM assets WHERE id = $1', [id]);
  return rows[0] ?? null;
}
