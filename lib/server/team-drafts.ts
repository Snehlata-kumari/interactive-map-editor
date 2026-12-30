import "server-only";
import { randomUUID } from "node:crypto";
import { validateProject } from "@/contract/validate.ts";
import type { ContractProject } from "@/contract/schema.ts";
import { fromContract } from "@/lib/contract-adapter";
import { checkDraft, type Draft } from "@/lib/draft";
import { buildProject } from "@/lib/project-init";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { removeAssets } from "./asset-store";
import { db } from "./db";

/** Drafts of new projects on the server. A draft is only its owner's: every function takes them. */
export async function listDrafts(userId: string): Promise<Draft[]> {
  const { rows } = await db()!.query<{ data: Draft }>("SELECT data FROM drafts WHERE owner_id = $1 ORDER BY updated_at DESC", [userId]);
  return rows.map((r) => r.data);
}

export async function findDraft(userId: string, id: string): Promise<Draft | null> {
  const { rows } = await db()!.query<{ data: Draft }>("SELECT data FROM drafts WHERE id = $1 AND owner_id = $2", [id, userId]);
  return rows[0]?.data ?? null;
}

/** A draft's version is its `updated` time, later than `after` even within a millisecond. */
const nextVersion = (after?: string) => new Date(Math.max(Date.now(), after ? Date.parse(after) + 1 : 0)).toISOString();

export async function insertDraft(userId: string, draft: Draft): Promise<Draft> {
  const saved = { ...draft, updated: nextVersion() };
  await db()!.query("INSERT INTO drafts (id, owner_id, data) VALUES ($1, $2, $3)", [saved.id, userId, JSON.stringify(saved)]);
  return saved;
}

/** The new version, or null when it was saved elsewhere since `base`. */
export async function saveDraft(userId: string, draft: Draft, base: string): Promise<string | null> {
  const updated = nextVersion(base);
  const { rowCount } = await db()!.query("UPDATE drafts SET data = $3, updated_at = now() WHERE id = $1 AND owner_id = $2 AND data->>'updated' = $4", [draft.id, userId, JSON.stringify({ ...draft, updated }), base]);
  return rowCount ? updated : null;
}

/** Deletes those drafts with the files still theirs. */
async function destroy(where: string, params: unknown[]) {
  const pool = db()!;
  const { rows } = await pool.query<{ path: string }>(`SELECT path FROM assets WHERE draft_id IN (SELECT id FROM drafts WHERE ${where})`, params);
  await pool.query(`DELETE FROM drafts WHERE ${where}`, params);
  await removeAssets(rows.map((r) => r.path));
}
export const removeDraft = (userId: string, id: string) => destroy("id = $1 AND owner_id = $2", [id, userId]);
export const removeOwnDrafts = (userId: string) => destroy("owner_id = $1", [userId]);

/** Removes one upload of a draft, given its address. */
export async function removeDraftFile(draftId: string, src: string) {
  const id = /^\/api\/assets\/([\w-]+)$/.exec(src)?.[1];
  if (!id) return;
  const { rows } = await db()!.query<{ path: string }>("DELETE FROM assets WHERE id = $1 AND draft_id = $2 RETURNING path", [id, draftId]);
  await removeAssets(rows.map((r) => r.path));
}

export type MadeTeamProject = { slug: string; notes: string[]; updated: string } | { errors: string[] } | { conflict: true };

/**
 * A complete draft → a server project its maker owns. The draft's files become
 * the project's (their addresses stay). All of it happens or none, and once.
 */
export async function makeTeamProject(t: ContractTemplate, draft: Draft, userId: string): Promise<MadeTeamProject> {
  const problems = checkDraft(t, draft);
  if (problems.length) return { errors: problems.map((i) => i.message) };
  const built = buildProject(t, draft, (f) => f.src);
  if (built.errors.length) return { errors: built.errors };
  const invalid = validateProject(built.project).filter((i) => i.severity === "error");
  if (invalid.length) return { errors: invalid.map((i) => `${i.path}: ${i.message}`) };

  const id = randomUUID();
  const baseId = randomUUID();
  const data = { ...fromContract(built.project), baseId };
  const updated = nextVersion(draft.updated);
  const client = await db()!.connect();
  try {
    await client.query("BEGIN");
    const made = { ...draft, updated, made: { slug: id, at: updated } };
    const claimed = await client.query("UPDATE drafts SET data = $3, updated_at = now() WHERE id = $1 AND owner_id = $2 AND data->>'updated' = $4 AND data->'made' IS NULL", [draft.id, userId, JSON.stringify(made), draft.updated]);
    if (!claimed.rowCount) {
      await client.query("ROLLBACK");
      return { conflict: true };
    }
    await client.query("INSERT INTO projects (id, owner_id, title, data, updated_by) VALUES ($1, $2, $3, $4, $2)", [id, userId, data.title.slice(0, 200), JSON.stringify(data)]);
    await client.query("INSERT INTO project_bases (id, project_id, data) VALUES ($1, $2, $3)", [baseId, id, JSON.stringify(built.project)]);
    await client.query("UPDATE assets SET project_id = $2, draft_id = NULL WHERE draft_id = $1", [draft.id, id]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  return { slug: id, notes: built.notes, updated };
}

export async function findBase(projectId: string, baseId: string): Promise<ContractProject | null> {
  const { rows } = await db()!.query<{ data: ContractProject }>("SELECT data FROM project_bases WHERE id = $1 AND project_id = $2", [baseId, projectId]);
  return rows[0]?.data ?? null;
}

export async function addBase(projectId: string, base: ContractProject): Promise<string> {
  const id = randomUUID();
  await db()!.query("INSERT INTO project_bases (id, project_id, data) VALUES ($1, $2, $3)", [id, projectId, JSON.stringify(base)]);
  return id;
}
