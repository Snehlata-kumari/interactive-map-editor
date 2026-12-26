import "server-only";
import { db } from "./db";

/**
 * Rate limits for the heavy tools, counted in the database so all server
 * instances share them. Without a database there is nobody to count: no limit.
 */
const LIMITS = {
  generate: { max: 40, minutes: 60 },
  "gis-import": { max: 20, minutes: 60 },
  publish: { max: 30, minutes: 60 },
  "units-api": { max: 60, minutes: 60 },
  "client-api": { max: 600, minutes: 60 },
  duplicate: { max: 20, minutes: 60 },
} as const;
export type Tool = keyof typeof LIMITS;

/** Counts this use; the refusal when `who` (a person or an API key) is over the limit. */
export async function tooMany(tool: Tool, who: string | undefined): Promise<Response | null> {
  if (!who || !db()) return null;
  const { max, minutes } = LIMITS[tool];
  const counted = await db()!
    .query<{ count: number; wait: number }>(
    `INSERT INTO tool_limits AS t (key, count, until) VALUES ($1, 1, now() + make_interval(mins => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN t.until <= now() THEN 1 ELSE t.count + 1 END,
       until = CASE WHEN t.until <= now() THEN now() + make_interval(mins => $2) ELSE t.until END
     RETURNING count, ceil(extract(epoch FROM until - now()))::int AS wait`,
    [`${tool}:${who}`, minutes],
    )
    // A count that can't be kept mustn't stop the tool itself.
    .catch((e: Error) => void console.error("[limits]", e.message));
  if (!counted) return null;
  const { count, wait } = counted.rows[0];
  if (count <= max) return null;
  return Response.json(
    { error: `Too many in a short time. Try again in ${Math.ceil(wait / 60)} min.`, code: 429 },
    { status: 429, headers: { "Retry-After": String(wait) } },
  );
}
