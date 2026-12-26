/**
 * The database and the uploaded files, to a folder and back (`npm run backup`,
 * `npm run restore`; docs/deploy.md). Files are on Vercel Blob when
 * BLOB_READ_WRITE_TOKEN is set, else under data/. Run by scripts/, so no
 * `server-only` here.
 */
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Connection } from "./migrate.ts";

const FOLDERS = ["assets", "published"];
/** Not worth keeping: signing in again makes them, and the schema comes from the migrations. */
const SKIPPED = new Set(["schema_migrations", "session", "verification", "rateLimit", "tool_limits"]);

/** Tables with the ones they point at first, so rows can be put back in this order. */
export function inOrder(tables: string[], links: { from: string; to: string }[]): string[] {
  const done: string[] = [];
  const visit = (table: string, above: Set<string>) => {
    if (done.includes(table)) return;
    if (above.has(table)) throw new Error(`Tables point at each other: ${[...above, table].join(" → ")}`);
    for (const l of links) if (l.from === table && l.to !== table) visit(l.to, new Set([...above, table]));
    done.push(table);
  };
  for (const table of [...tables].sort()) visit(table, new Set());
  return done.filter((t) => tables.includes(t));
}

async function tablesInOrder(db: Connection): Promise<string[]> {
  const names = await db.query("SELECT table_name AS name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'");
  const links = await db.query(
    `SELECT c.relname AS "from", p.relname AS "to" FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
      WHERE k.contype = 'f' AND k.connamespace = current_schema()::regnamespace`,
  );
  const tables = names.rows.map((r) => (r as { name: string }).name).filter((t) => !SKIPPED.has(t));
  return inOrder(tables, links.rows as { from: string; to: string }[]);
}

const onBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN?.trim();

async function filesOut(dir: string): Promise<number> {
  let count = 0;
  if (onBlob()) {
    const { get, list } = await import("@vercel/blob");
    for (const folder of FOLDERS) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: `${folder}/`, cursor });
        for (const b of page.blobs) {
          const blob = await get(b.pathname, { access: "private" });
          if (blob?.statusCode !== 200) throw new Error(`Couldn't read ${b.pathname}`);
          const to = path.join(dir, "files", b.pathname);
          await mkdir(path.dirname(to), { recursive: true });
          await writeFile(to, Buffer.from(await new Response(blob.stream).arrayBuffer()));
          count++;
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    }
    return count;
  }
  for (const folder of FOLDERS) {
    const from = path.join(process.cwd(), "data", folder);
    const entries = await readdir(from, { recursive: true, withFileTypes: true }).catch(() => []);
    if (!entries.length) continue;
    await cp(from, path.join(dir, "files", folder), { recursive: true });
    count += entries.filter((e) => e.isFile()).length;
  }
  return count;
}

async function filesIn(dir: string): Promise<number> {
  const root = path.join(dir, "files");
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
  const files = entries.filter((e) => e.isFile()).map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join("/"));
  for (const name of files) {
    if (onBlob()) {
      const { put } = await import("@vercel/blob");
      await put(name, await readFile(path.join(root, name)), { access: "private", addRandomSuffix: false, allowOverwrite: true });
    } else await cp(path.join(root, name), path.join(process.cwd(), "data", name));
  }
  return files.length;
}

/** Writes `dir/database.json` and `dir/files/`. The folder holds password hashes: keep it private. */
export async function backup(db: Connection, dir: string): Promise<{ rows: number; files: number }> {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const tables: Record<string, string> = {};
  let rows = 0;
  // One moment's picture of every table.
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    for (const table of await tablesInOrder(db)) {
      const found = (await db.query(`SELECT COUNT(*)::int AS count, COALESCE(json_agg(t), '[]')::text AS rows FROM "${table}" t`)).rows[0] as { count: number; rows: string };
      // Kept as the database's own text: parsing it here would reorder keys.
      tables[table] = found.rows;
      rows += found.count;
    }
  } finally {
    await db.query("COMMIT");
  }
  await writeFile(path.join(dir, "database.json"), JSON.stringify({ made: new Date().toISOString(), tables }), { mode: 0o600 });
  return { rows, files: await filesOut(dir) };
}

/** Into a migrated database with nobody in it; refused otherwise, so nothing is overwritten. */
export async function restore(db: Connection, dir: string): Promise<{ rows: number; files: number }> {
  const { tables } = JSON.parse(await readFile(path.join(dir, "database.json"), "utf8")) as { tables: Record<string, string> };
  const used = (await db.query('SELECT (EXISTS (SELECT 1 FROM "user") OR EXISTS (SELECT 1 FROM projects)) AS used')).rows[0] as { used: boolean };
  if (used.used) throw new Error("This database already has people or projects. Restore into a new, migrated one");
  let rows = 0;
  await db.query("BEGIN");
  try {
    for (const table of await tablesInOrder(db)) {
      if (!tables[table]) continue;
      const done = await db.query(`INSERT INTO "${table}" SELECT * FROM json_populate_recordset(NULL::"${table}", $1::json) RETURNING 1`, [tables[table]]);
      rows += done.rows.length;
    }
    // The activity list's numbering goes on after the restored entries.
    await db.query("SELECT setval(pg_get_serial_sequence('activity', 'id'), COALESCE((SELECT MAX(id) FROM activity), 0) + 1, false)");
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
  return { rows, files: await filesIn(dir) };
}
