import "server-only";
import { gunzipSync } from "node:zlib";
import { z } from "zod";
import type { Project } from "@/lib/types";

/** The most a project's JSON may be, unpacked. */
const MAX_BYTES = 25 * 1024 * 1024;

const shape = z.looseObject({ id: z.string(), kind: z.string(), points: z.array(z.unknown()) });
const schema = z.looseObject({
  title: z.string().trim().min(1),
  startScene: z.string(),
  categories: z.array(z.looseObject({ id: z.string() })),
  scenes: z.array(z.looseObject({ id: z.string(), image: z.string(), shapes: z.array(shape) })),
});

/** The project a save sends (gzipped JSON, to stay under Vercel's request limit). */
export async function projectFrom(request: Request): Promise<Project | Response> {
  const refuse = (error: string, status: number) => Response.json({ error, code: status }, { status });
  try {
    const sent = Buffer.from(await request.arrayBuffer());
    const json = request.headers.get("content-type") === "application/gzip" ? gunzipSync(sent, { maxOutputLength: MAX_BYTES }) : sent;
    if (json.length > MAX_BYTES) return refuse("The project is too large to save", 413);
    const checked = schema.safeParse(JSON.parse(json.toString("utf8")));
    return checked.success ? (checked.data as unknown as Project) : refuse("That isn't a project", 400);
  } catch (e) {
    return (e as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? refuse("The project is too large to save", 413) : refuse("That isn't a project", 400);
  }
}
