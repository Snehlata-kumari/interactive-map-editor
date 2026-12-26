import "server-only";
import { gunzipSync } from "node:zlib";
import { PROJECT } from "@/lib/request-schemas";
import type { Project } from "@/lib/types";

/** The most a project's JSON may be, unpacked. */
const MAX_BYTES = 25 * 1024 * 1024;

/** The project a save sends (gzipped JSON, to stay under Vercel's request limit). */
export async function projectFrom(request: Request): Promise<Project | Response> {
  const refuse = (error: string, status: number) => Response.json({ error, code: status }, { status });
  try {
    const sent = Buffer.from(await request.arrayBuffer());
    const json = request.headers.get("content-type") === "application/gzip" ? gunzipSync(sent, { maxOutputLength: MAX_BYTES }) : sent;
    if (json.length > MAX_BYTES) return refuse("The project is too large to save", 413);
    const sentProject: unknown = JSON.parse(json.toString("utf8"));
    return PROJECT.isValidSync(sentProject, { strict: true }) ? (sentProject as unknown as Project) : refuse("That isn't a project", 400);
  } catch (e) {
    return (e as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? refuse("The project is too large to save", 413) : refuse("That isn't a project", 400);
  }
}
