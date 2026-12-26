import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";

/** The record of a project's uploaded files; the bytes are in asset-store. */
export const newAssetPath = (projectId: string, extension: string) => `assets/${projectId}/${randomUUID()}.${extension}`;

export async function recordAsset(projectId: string, asset: { path: string; type: string; bytes: number }, by: string): Promise<string> {
  const id = randomUUID();
  await db()!.query("INSERT INTO assets (id, project_id, path, type, bytes, created_by) VALUES ($1, $2, $3, $4, $5, $6)", [id, projectId, asset.path, asset.type, asset.bytes, by]);
  return `/api/assets/${id}`;
}

export async function findAsset(id: string) {
  const { rows } = await db()!.query<{ projectId: string; path: string; type: string }>('SELECT project_id AS "projectId", path, type FROM assets WHERE id = $1', [id]);
  return rows[0] ?? null;
}
