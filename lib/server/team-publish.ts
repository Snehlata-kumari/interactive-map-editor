import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { ContractProject } from "@/contract/schema.ts";
import { validateProject } from "@/contract/validate.ts";
import { extensionFor } from "@/lib/asset-types";
import { forVisitors, toContract, toPreviewContract } from "@/lib/contract-adapter";
import { applyDetails } from "@/lib/plot-details";
import { isPreviewId, isSlug, mapStrings, newPreviewId, publishId, slugFrom } from "@/lib/publish-id";
import { fileStore } from "@/lib/store/file-store";
import { canPublish, copyMedia, mediaNames, removePublished } from "@/lib/store/published-store";
import type { Project } from "@/lib/types";
import { db } from "./db";
import { findBase } from "./team-drafts";
import { withUnitData } from "./team-units";

/**
 * Publishing server projects: versions, restore, unpublish, preview links and
 * what the application reads. Callers check access first (team-projects findProject).
 */
const ASSET = /^\/api\/assets\/([\w-]+)$/;
export const PREVIEW_DAYS = 7;

type Asset = { id: string; path: string; type: string };
export type Refusal = { status: number; error: string };
export interface Version {
  number: number;
  note: string | null;
  publishedAt: string;
  by: string | null;
  isLive: boolean;
}
export interface PublishState {
  slug: string | null;
  /** The address it gets if published without choosing one. */
  suggestedSlug: string;
  live: { number: number; publishedAt: string } | null;
  /** Saved since the live version was published. */
  hasChanges: boolean;
  previewUntil: string | null;
}

const draft = async (projectId: string) => {
  const { rows } = await db()!.query<{ data: Project; version: number; slug: string | null }>("SELECT data, version, slug FROM projects WHERE id = $1 AND deleted_at IS NULL", [projectId]);
  return rows[0] ?? null;
};
const assetsOf = async (projectId: string) =>
  new Map((await db()!.query<Asset>("SELECT id, path, type FROM assets WHERE project_id = $1", [projectId])).rows.map((a) => [a.id, a]));
const fileName = (a: Asset) => `${a.id}.${extensionFor(a.type) || "bin"}`;

/** The project in the application's format, its own uploads at /published/<id>/<name>. */
export async function forApplication(projectId: string, id: string, project: Project) {
  const base = project.baseId ? await findBase(projectId, project.baseId) : null;
  // A project made here shows its plot details as the editor's viewer does.
  const contract = project.contract ? forVisitors(toContract(project, base ?? undefined)) : toPreviewContract(applyDetails(project, project.details ?? {}));
  // Only this project's files: an address of another project's stays as it is, and leads nowhere for visitors.
  const own = await assetsOf(projectId);
  const files = new Map<string, Asset>();
  const document = mapStrings(contract, (s) => {
    const asset = own.get(ASSET.exec(s)?.[1] ?? "");
    if (!asset) return s;
    files.set(fileName(asset), asset);
    return `/published/${id}/${fileName(asset)}`;
  });
  return { document, files };
}

/** Puts the files that aren't there yet where visitors can read them. */
async function copyFiles(id: string, files: Map<string, Asset>) {
  const have = await mediaNames(id);
  for (const [name, asset] of files) if (!have.has(name)) await copyMedia(asset.path, id, name, asset.type);
}

/** The id its published files are kept under; made once, so the addresses stay. */
async function filesId(projectId: string): Promise<string> {
  const { rows } = await db()!.query<{ key: string }>("UPDATE projects SET publish_key = COALESCE(publish_key, $2) WHERE id = $1 RETURNING publish_key AS key", [projectId, randomUUID()]);
  return publishId(rows[0].key);
}

/** Taken by another project, or by one of the site's own files. */
async function isTaken(slug: string, projectId: string): Promise<boolean> {
  if (await fileStore.raw(slug)) return true;
  return !!(await db()!.query("SELECT 1 FROM projects WHERE slug = $1 AND id <> $2", [slug, projectId])).rows.length;
}

async function freeSlug(title: string, projectId: string): Promise<string> {
  const base = slugFrom(title);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await isTaken(slug, projectId))) return slug;
  }
}

/** Adds the next version and makes it the live one; false when the project was deleted meanwhile. */
async function addVersion(projectId: string, v: { document: unknown; draftVersion: number; note: string | null; by: string; slug: string }): Promise<boolean> {
  const client = await db()!.connect();
  try {
    await client.query("BEGIN");
    // Locks the row: two publishes at once take their numbers in turn.
    const { rows } = await client.query("SELECT 1 FROM projects WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", [projectId]);
    if (!rows.length) {
      await client.query("ROLLBACK");
      return false;
    }
    const id = randomUUID();
    await client.query(
      `INSERT INTO project_versions (id, project_id, number, document, draft_version, note, published_by)
       SELECT $1, $2, COALESCE(MAX(number), 0) + 1, $3, $4, $5, $6 FROM project_versions WHERE project_id = $2`,
      [id, projectId, JSON.stringify(v.document), v.draftVersion, v.note, v.by],
    );
    await client.query("UPDATE projects SET slug = COALESCE(slug, $2), published_version_id = $3 WHERE id = $1", [projectId, v.slug, id]);
    await client.query("COMMIT");
    return true;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Publishes what was last saved as a new version. The draft isn't changed. */
export async function publish(projectId: string, by: string, asked: { note?: string; slug?: string }): Promise<Refusal | null> {
  const gone = { status: 404, error: "No such project" };
  const row = await draft(projectId);
  if (!row) return gone;
  if (!row.data.scenes.length) return { status: 422, error: "Add a picture before publishing" };
  const chosen = asked.slug?.trim();
  if (chosen && row.slug && chosen !== row.slug) return { status: 409, error: `This project's address is already "${row.slug}"` };
  if (chosen && !isSlug(chosen)) return { status: 400, error: "An address is small letters, numbers and hyphens, such as marina-residences" };
  if (chosen && !row.slug && (await isTaken(chosen, projectId))) return { status: 409, error: "That address is taken" };

  const id = await filesId(projectId);
  const { document, files } = await forApplication(projectId, id, row.data);
  const errors = validateProject(document).filter((i) => i.severity === "error");
  if (errors.length) return { status: 422, error: `Not published. ${errors[0].path}: ${errors[0].message}${errors.length > 1 ? ` (and ${errors.length - 1} more)` : ""}` };
  if (files.size && !canPublish()) return { status: 503, error: "No storage is connected (Vercel → Storage → Blob)" };
  // Files first, so visitors never get a version whose pictures aren't there yet.
  if (files.size) await copyFiles(id, files);

  const slug = row.slug ?? chosen ?? (await freeSlug(row.data.title, projectId));
  try {
    if (await addVersion(projectId, { document, draftVersion: row.version, note: asked.note?.trim() || null, by, slug })) return null;
  } catch (e) {
    // Another project took the address in the same moment.
    if ((e as { code?: string }).code === "23505") return { status: 409, error: "That address is taken" };
    throw e;
  }
  await removePublished(id);
  return gone;
}

export async function publishState(projectId: string): Promise<PublishState | null> {
  const { rows } = await db()!.query<{ slug: string | null; title: string; version: number; number: number | null; publishedAt: string; draftVersion: number; previewUntil: string | null }>(
    `SELECT p.slug, p.title, p.version, v.number, v.published_at AS "publishedAt", v.draft_version AS "draftVersion",
            (SELECT MAX(expires_at) FROM preview_links l WHERE l.project_id = p.id AND l.expires_at > now()) AS "previewUntil"
       FROM projects p LEFT JOIN project_versions v ON v.id = p.published_version_id
      WHERE p.id = $1 AND p.deleted_at IS NULL`,
    [projectId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    slug: row.slug,
    suggestedSlug: row.slug ?? (await freeSlug(row.title, projectId)),
    live: row.number === null ? null : { number: row.number, publishedAt: row.publishedAt },
    hasChanges: row.number !== null && row.version !== row.draftVersion,
    previewUntil: row.previewUntil,
  };
}

/** Newest first. */
export async function versions(projectId: string): Promise<Version[]> {
  const { rows } = await db()!.query<Version>(
    `SELECT v.number, v.note, v.published_at AS "publishedAt", u.name AS by, v.id IS NOT DISTINCT FROM p.published_version_id AS "isLive"
       FROM project_versions v JOIN projects p ON p.id = v.project_id LEFT JOIN "user" u ON u.id = v.published_by
      WHERE v.project_id = $1 ORDER BY v.number DESC`,
    [projectId],
  );
  return rows;
}

/** Makes an earlier version the live one again (also after unpublishing). The draft isn't changed. */
export async function restoreVersion(projectId: string, number: number): Promise<Refusal | null> {
  const { rows } = await db()!.query<{ id: string; document: unknown }>("SELECT id, document FROM project_versions WHERE project_id = $1 AND number = $2", [projectId, number]);
  const found = rows[0];
  if (!found) return { status: 404, error: "No such version" };
  const id = await filesId(projectId);
  const own = new Map([...(await assetsOf(projectId)).values()].map((a) => [fileName(a), a]));
  const files = new Map<string, Asset>();
  mapStrings(found.document, (s) => {
    const name = s.startsWith(`/published/${id}/`) ? s.slice(`/published/${id}/`.length) : "";
    const asset = own.get(name);
    if (asset) files.set(name, asset);
    return s;
  });
  if (files.size && !canPublish()) return { status: 503, error: "No storage is connected (Vercel → Storage → Blob)" };
  if (files.size) await copyFiles(id, files);
  await db()!.query("UPDATE projects SET published_version_id = $2 WHERE id = $1 AND deleted_at IS NULL", [projectId, found.id]);
  return null;
}

/** Stops showing those projects to visitors. Their versions and addresses are kept. */
export async function unpublish(where: string, params: unknown[]) {
  const { rows } = await db()!.query<{ id: string; key: string }>(`SELECT id, publish_key AS key FROM projects WHERE publish_key IS NOT NULL AND (${where})`, params);
  for (const row of rows) {
    await db()!.query("UPDATE projects SET published_version_id = NULL WHERE id = $1", [row.id]);
    await removePublished(await publishId(row.key));
  }
}
export const unpublishProject = (projectId: string) => unpublish("id = $1", [projectId]);

/** The live version at an address, with today's unit data; null when nothing is published there. */
export async function publishedBySlug(slug: string): Promise<{ version: string; document: unknown } | null> {
  if (!db() || !isSlug(slug)) return null;
  const { rows } = await db()!.query<{ id: string; version: string; rev: number; document: ContractProject }>(
    `SELECT p.id, v.id AS version, p.units_rev AS rev, v.document FROM projects p JOIN project_versions v ON v.id = p.published_version_id
      WHERE p.slug = $1 AND p.deleted_at IS NULL`,
    [slug],
  );
  const live = rows[0];
  // The version says when to read again: a publish, a restore or new unit data.
  return live ? { version: `${live.version}-${live.rev}`, document: await withUnitData(live.id, live.document) } : null;
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** A new preview link's id. Only its hash is kept, so it is shown once. */
export async function createPreview(projectId: string, by: string): Promise<string> {
  const id = newPreviewId();
  await db()!.query("DELETE FROM preview_links WHERE expires_at <= now()");
  await db()!.query("INSERT INTO preview_links (token_hash, project_id, expires_at, created_by) VALUES ($1, $2, now() + make_interval(days => $3), $4)", [hash(id), projectId, PREVIEW_DAYS, by]);
  return id;
}

export const removePreviews = (projectId: string) => db()!.query("DELETE FROM preview_links WHERE project_id = $1", [projectId]);

async function previewed(id: string) {
  if (!db() || !isPreviewId(id)) return null;
  const { rows } = await db()!.query<{ projectId: string; data: Project; version: number; rev: number }>(
    `SELECT p.id AS "projectId", p.data, p.version, p.units_rev AS rev FROM preview_links l JOIN projects p ON p.id = l.project_id
      WHERE l.token_hash = $1 AND l.expires_at > now() AND p.deleted_at IS NULL`,
    [hash(id)],
  );
  return rows[0] ?? null;
}

/** The saved draft behind a preview link, as the application would show it. */
export async function previewProject(id: string): Promise<{ version: string; document: unknown } | null> {
  const found = await previewed(id);
  if (!found) return null;
  const { document } = await forApplication(found.projectId, id, found.data);
  return { version: `${found.version}-${found.rev}`, document: await withUnitData(found.projectId, document) };
}

/** A file of that draft, by the name its document gives it. */
export async function previewFile(id: string, name: string): Promise<{ path: string; type: string } | null> {
  const found = await previewed(id);
  return (found && [...(await assetsOf(found.projectId)).values()].find((a) => fileName(a) === name)) ?? null;
}
