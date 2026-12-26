/**
 * Database changes as plain SQL files, db/migrations/NNNN_name.sql, applied in
 * name order, each once and in its own transaction. Never edit one that has
 * run somewhere: add the next. Also run by scripts/db-migrate.mts, so no
 * `server-only` here.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** One connection (a transaction can't span a pool). */
export interface Connection {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

export const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");
const NAME = /^\d{4}_[a-z0-9_]+\.sql$/;

export async function migrationFiles(dir = MIGRATIONS_DIR): Promise<string[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const wrong = files.find((f) => !NAME.test(f));
  if (wrong) throw new Error(`${wrong}: a migration is named like 0001_projects.sql`);
  return files;
}

/** The names already applied; none before the first run. */
export async function applied(db: Connection): Promise<Set<string>> {
  const { rows } = await db.query("SELECT to_regclass('schema_migrations') IS NOT NULL AS made");
  if (!(rows[0] as { made: boolean }).made) return new Set();
  const done = await db.query("SELECT name FROM schema_migrations");
  return new Set(done.rows.map((r) => (r as { name: string }).name));
}

/** What a database has and lacks; reads only. `unknown`: applied there but not
 *  in this code, so the database is newer than what is checked out. */
export async function migrationStatus(db: Connection, dir = MIGRATIONS_DIR) {
  const files = await migrationFiles(dir);
  const done = await applied(db);
  return { applied: files.filter((f) => done.has(f)), pending: files.filter((f) => !done.has(f)), unknown: [...done].filter((f) => !files.includes(f)).sort() };
}

/** "host:port/database" of a connection string: what to show, never the password. */
export function target(url: string): string {
  if (!URL.canParse(url)) return "(unreadable address)";
  const { host, pathname } = new URL(url);
  return `${host}${pathname}`;
}

/** Applies what hasn't been; returns the names applied now. */
export async function migrate(db: Connection, dir = MIGRATIONS_DIR): Promise<string[]> {
  const files = await migrationFiles(dir);
  const ran: string[] = [];
  const locked = async (work: () => Promise<void>) => {
    await db.query("BEGIN");
    try {
      // Held until the transaction ends: two deploys at once take turns.
      await db.query("SELECT pg_advisory_xact_lock(hashtext('schema_migrations'))");
      await work();
      await db.query("COMMIT");
    } catch (e) {
      await db.query("ROLLBACK");
      throw e;
    }
  };
  await locked(async () => {
    await db.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  });
  for (const name of files) {
    const sql = await readFile(path.join(dir, name), "utf8");
    await locked(async () => {
      if ((await applied(db)).has(name)) return;
      await db.query(sql);
      await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      ran.push(name);
    });
  }
  return ran;
}
