import "server-only";
import { randomUUID } from "node:crypto";
import type { Project } from "@/lib/types";
import type { SignedIn } from "./access";
import { removeAssets } from "./asset-store";
import { db } from "./db";
import { removePreviews, unpublish, unpublishProject } from "./team-publish";
import { accessTo, can, TRASH_DAYS, type Access, type Action, type MemberRole } from "./project-access";

/** Server projects in the database. Every function that takes a person checks their access. */
export interface ProjectRow {
  id: string;
  title: string;
  data: Project;
  version: number;
  access: Access;
}
export interface ProjectSummary {
  id: string;
  title: string;
  scenes: number;
  /** The first scene's picture. */
  cover: string | null;
  updatedAt: string;
  deletedAt: string | null;
  owner: string;
  access: Access;
}

/** Projects shared with this address before the person had an account. Their
 *  address is confirmed: nobody signs in without opening a link sent to it. */
async function claimInvites(user: SignedIn) {
  await db()!.query(
    `WITH taken AS (DELETE FROM project_invites WHERE email = lower($2) RETURNING project_id, role)
     INSERT INTO project_members (project_id, user_id, role) SELECT project_id, $1, role FROM taken ON CONFLICT DO NOTHING`,
    [user.id, user.email],
  );
}

/** Deletes the projects that have been in the trash too long; how many. */
export async function emptyTrash(): Promise<number> {
  const where = "deleted_at < now() - make_interval(days => $1)";
  const { rows } = await db()!.query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM projects WHERE ${where}`, [TRASH_DAYS]);
  if (rows[0].count) await destroy(where, [TRASH_DAYS]);
  return rows[0].count;
}

/** Deletes those projects for good, with their files. */
async function destroy(where: string, params: unknown[]) {
  const pool = db()!;
  await unpublish(where, params);
  const { rows } = await pool.query<{ path: string }>(`SELECT path FROM assets WHERE project_id IN (SELECT id FROM projects WHERE ${where})`, params);
  await pool.query(`DELETE FROM projects WHERE ${where}`, params);
  await removeAssets(rows.map((r) => r.path));
}

export async function listProjects(user: SignedIn): Promise<ProjectSummary[]> {
  await claimInvites(user);
  await emptyTrash();
  const { rows } = await db()!.query<Omit<ProjectSummary, "access"> & { ownerId: string; memberRole: MemberRole | null }>(
    `SELECT p.id, p.title, json_array_length((p.data->'scenes')::json) AS scenes, p.data->'scenes'->0->>'image' AS cover, p.updated_at AS "updatedAt", p.deleted_at AS "deletedAt",
            o.name AS owner, p.owner_id AS "ownerId", m.role AS "memberRole"
       FROM projects p JOIN "user" o ON o.id = p.owner_id
       LEFT JOIN project_members m ON m.project_id = p.id AND m.user_id = $1
      WHERE p.owner_id = $1 OR m.user_id IS NOT NULL OR $2
      ORDER BY p.updated_at DESC`,
    [user.id, user.role === "admin"],
  );
  return rows
    .map(({ ownerId, memberRole, ...p }) => ({ ...p, access: accessTo(user, { ownerId, memberRole })! }))
    .filter((p) => !p.deletedAt || can(p.access, "manage"));
}

/**
 * The project if this person may do `action`; 404 when they have no access
 * (so names don't leak), 403 when their access is too low. `trashed`: look
 * among deleted ones instead.
 */
export async function findProject(user: SignedIn, id: string, action: Action, trashed = false): Promise<ProjectRow | Response> {
  await claimInvites(user);
  const { rows } = await db()!.query<Omit<ProjectRow, "access"> & { ownerId: string; memberRole: MemberRole | null }>(
    `SELECT p.id, p.title, p.data, p.version, p.owner_id AS "ownerId", m.role AS "memberRole"
       FROM projects p LEFT JOIN project_members m ON m.project_id = p.id AND m.user_id = $2
      WHERE p.id = $1 AND (p.deleted_at IS NOT NULL) = $3`,
    [id, user.id, trashed],
  );
  const row = rows[0];
  const access = row && accessTo(user, row);
  if (!row || !access) return Response.json({ error: "No such project", code: 404 }, { status: 404 });
  if (!can(access, action)) return Response.json({ error: "Your access to this project doesn't allow that", code: 403 }, { status: 403 });
  return { id: row.id, title: row.title, data: row.data, version: row.version, access };
}

export async function createProject(user: SignedIn, title: string): Promise<string> {
  const id = randomUUID();
  const data: Project = { title, startScene: "", categories: [], scenes: [] };
  await db()!.query("INSERT INTO projects (id, owner_id, title, data, updated_by) VALUES ($1, $2, $3, $4, $2)", [id, user.id, title, JSON.stringify(data)]);
  return id;
}

/** The new version, or null when it was saved elsewhere since `version`. */
export async function saveProject(id: string, data: Project, version: number, by: string): Promise<number | null> {
  const { rows } = await db()!.query<{ version: number }>(
    `UPDATE projects SET data = $2, title = $3, version = version + 1, updated_at = now(), updated_by = $4
      WHERE id = $1 AND version = $5 AND deleted_at IS NULL RETURNING version`,
    [id, JSON.stringify(data), data.title.slice(0, 200), by, version],
  );
  return rows[0]?.version ?? null;
}

/** A deleted project stops being shown at once: published version and preview links. */
export async function trashProject(id: string) {
  await db()!.query("UPDATE projects SET deleted_at = now() WHERE id = $1", [id]);
  await unpublishProject(id);
  await removePreviews(id);
}
export const restoreProject = (id: string) => db()!.query("UPDATE projects SET deleted_at = NULL WHERE id = $1", [id]);
export const deleteForGood = (id: string) => destroy("id = $1", [id]);

/** An account can't be deleted while it owns projects (those in the trash go with it). */
export async function ownsProjects(userId: string): Promise<boolean> {
  const { rows } = await db()!.query("SELECT 1 FROM projects WHERE owner_id = $1 AND deleted_at IS NULL LIMIT 1", [userId]);
  return rows.length > 0;
}
export const deleteOwnTrash = (userId: string) => destroy("owner_id = $1 AND deleted_at IS NOT NULL", [userId]);
