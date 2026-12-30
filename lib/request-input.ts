import type { Schema } from "yup";

/**
 * Reading what a request sends, for the route handlers. Each gives the value or
 * the refusal to send back, never a crash on a bad body.
 */
const refuse = (error: string, status: number) => Response.json({ error, code: status }, { status });

/**
 * A JSON body that fits `schema`. It must say it is JSON: a browser then asks
 * first before another site may send it here. The body is handed on as sent
 * (not the parser's copy), so a saved file keeps its order and spacing.
 */
export async function readJson<T>(request: Request, schema: Schema, message = "That request isn't valid"): Promise<T | Response> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return refuse("Send JSON", 415);
  const body: unknown = await request.json().catch(() => undefined);
  return body !== undefined && schema.isValidSync(body, { strict: true }) ? (body as T) : refuse(message, 400);
}

/** A form sent by this site's own pages (any site can post a form at another). */
export async function readForm(request: Request): Promise<FormData | Response> {
  const origin = request.headers.get("origin");
  if (origin) {
    const from = URL.canParse(origin) ? new URL(origin).host : null;
    if (!from || (from !== request.headers.get("host") && from !== request.headers.get("x-forwarded-host"))) return refuse("Not from this site", 403);
  }
  return request.formData().catch(() => refuse("That upload couldn't be read", 400));
}
