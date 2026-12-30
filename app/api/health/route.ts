import { list } from "@vercel/blob";
import { db } from "@/lib/server/db";
import { health } from "@/lib/server/health";
import { applied, migrationFiles } from "@/lib/server/migrate";

/**
 * GET /api/health → { ok, database, storage, pendingMigrations }: 200 when the
 * backend is ready, 503 when a part is missing or doesn't answer. Public, for
 * checking a deploy; says nothing about how things are set up.
 */
export async function GET() {
  const pool = db();
  const report = await health({
    database: pool && (() => pool.query("SELECT 1")),
    storage: process.env.BLOB_READ_WRITE_TOKEN ? () => list({ limit: 1 }) : null,
    pending: async () => {
      const done = await applied(pool!);
      return (await migrationFiles()).filter((f) => !done.has(f)).length;
    },
  });
  return Response.json(report, { status: report.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
