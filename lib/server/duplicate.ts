import "server-only";
import { randomUUID } from "node:crypto";
import type { Project } from "@/lib/types";
import { mapStrings } from "@/lib/publish-id";
import { extensionFor } from "@/lib/asset-types";
import { canKeepAssets, copyAsset, removeAssets } from "./asset-store";
import { db } from "./db";
import { newAssetPath } from "./team-assets";

/**
 * A copy of a project for this person: its draft, pictures, template data and
 * unit data. Not its people, versions, address, preview links or API keys.
 * The caller checks access first.
 */
export async function duplicateProject(projectId: string, userId: string): Promise<{ id: string } | { error: string; status: number }> {
  const pool = db()!;
  const source = (await pool.query<{ title: string; data: Project }>("SELECT title, data FROM projects WHERE id = $1 AND deleted_at IS NULL", [projectId])).rows[0];
  if (!source) return { error: "No such project", status: 404 };
  const assets = (await pool.query<{ id: string; path: string; type: string; bytes: string }>("SELECT id, path, type, bytes FROM assets WHERE project_id = $1", [projectId])).rows;
  if (assets.length && !canKeepAssets()) return { error: "No file storage is connected (Vercel → Storage → Blob)", status: 503 };
  const bases = (await pool.query<{ id: string; data: unknown }>("SELECT id, data FROM project_bases WHERE project_id = $1", [projectId])).rows;

  const id = randomUUID();
  // Old address or id → new one, everywhere in the draft and its template data.
  const renamed = new Map<string, string>();
  const copies = assets.map((a) => {
    const copy = { ...a, from: a.path, id: randomUUID(), path: newAssetPath(id, extensionFor(a.type) || "bin") };
    renamed.set(`/api/assets/${a.id}`, `/api/assets/${copy.id}`);
    return copy;
  });
  const newBases = bases.map((b) => {
    const copy = { id: randomUUID(), data: b.data };
    renamed.set(b.id, copy.id);
    return copy;
  });
  const rename = <T>(value: T) => mapStrings(value, (s) => renamed.get(s) ?? s) as T;
  const title = `${source.title} (copy)`.slice(0, 200);
  const data = { ...rename(source.data), title };
  if (source.data.baseId) data.baseId = renamed.get(source.data.baseId) ?? source.data.baseId;

  const written: string[] = [];
  const client = await pool.connect();
  try {
    // Files first: a project must never point at files that aren't there.
    for (const c of copies) {
      await copyAsset(c.from, c.path, c.type);
      written.push(c.path);
    }
    await client.query("BEGIN");
    await client.query("INSERT INTO projects (id, owner_id, title, data, updated_by) VALUES ($1, $2, $3, $4, $2)", [id, userId, title, JSON.stringify(data)]);
    for (const c of copies) await client.query("INSERT INTO assets (id, project_id, path, type, bytes, created_by) VALUES ($1, $2, $3, $4, $5, $6)", [c.id, id, c.path, c.type, c.bytes, userId]);
    for (const b of newBases) await client.query("INSERT INTO project_bases (id, project_id, data) VALUES ($1, $2, $3)", [b.id, id, JSON.stringify(rename(b.data))]);
    await client.query(
      `INSERT INTO unit_data (project_id, hotspot_id, status, price, area, extra, source, updated_by)
       SELECT $2, hotspot_id, status, price, area, extra, source, $3 FROM unit_data WHERE project_id = $1`,
      [projectId, id, userId],
    );
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    await removeAssets(written);
    throw e;
  } finally {
    client.release();
  }
  return { id };
}
