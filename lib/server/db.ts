import "server-only";
import { Pool } from "pg";

/**
 * The database (Postgres on Neon; any Postgres works). One pool per server
 * process, made on first use, so the app still starts without one: local
 * `files` mode needs no database.
 */
let pool: Pool | undefined;

/** Null when this site has no database set up (DATABASE_URL). */
export function db(): Pool | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!pool) {
    pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
    // An idle connection the server closed must not take the process down.
    pool.on("error", (e) => console.error("database connection lost:", e.message));
  }
  return pool;
}
