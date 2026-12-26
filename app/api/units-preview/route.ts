import { readJson } from "@/lib/request-input";
import { UNITS_PREVIEW } from "@/lib/request-schemas";
import { fetchItems, fetchPage } from "@/contract/units-fetch.ts";
import type { ContractUnitsSource } from "@/contract/schema.ts";
import { tokenVariable, urlProblem } from "@/lib/units-setup";
import { gate } from "@/lib/server/gate";

/**
 * Reads a client's units API for the editor's "Connect API": POST
 * { url, auth?, header?, list?, paging?, all? } → { json } (one answer, to look
 * at) or, with `all`, { items } (the whole list, read as the site reads it).
 *
 * Dev only: it calls any address it is given. The token never reaches the
 * browser and is looked up by the address's host (UNITS_API_TOKEN_<HOST>), so
 * it can't be sent anywhere else.
 */
type Body = Pick<ContractUnitsSource, "auth" | "header" | "list" | "paging"> & { url: string; all?: boolean };

/** Not a secret: the POC site's own reference API, on this computer. */
const REFERENCE_TOKEN = "reference-demo-token";
const refuse = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const { refused } = await gate(request);
  if (refused) return refused;
  if (process.env.NODE_ENV !== "development") return refuse("Reading an API is only available in `npm run dev`. Use a sample answer instead.", 403);
  // Only this editor's own pages: another site open in the browser must not
  // make this server call things (a JSON body also forces the browser to ask first).
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) return refuse("Not from the editor", 403);

  const body = await readJson<Body>(request, UNITS_PREVIEW, "Check the address and how it is read");
  if (body instanceof Response) return body;
  const { url, auth = "none", header = "X-API-Key", list, paging, all } = body;
  const wrong = urlProblem(url);
  if (wrong) return refuse(`The address: ${wrong}`);

  const headers: Record<string, string> = {};
  if (auth !== "none") {
    const name = tokenVariable(url);
    const token = process.env[name]?.trim() || (["localhost", "127.0.0.1"].includes(new URL(url).hostname) ? REFERENCE_TOKEN : "");
    if (!token) return refuse(`This address needs its token on the server: add ${name}=… to .env.local, then read again.`);
    if (auth === "bearer") headers.Authorization = `Bearer ${token}`;
    else headers[header] = token;
  }
  try {
    if (all) return Response.json({ items: await fetchItems({ url, list, paging }, headers) });
    return Response.json({ json: await fetchPage(new URL(url), headers) });
  } catch (e) {
    return refuse(explain(e as Error), 502);
  }
}

function explain(e: Error): string {
  if (e.name === "TimeoutError") return "The API didn't answer within 15 seconds.";
  if (e instanceof SyntaxError) return "The address answered, but not with JSON.";
  if (/answered 40[13]$/.test(e.message)) return `${e.message}: it refused the sign-in. Check how the token is sent, and the token itself.`;
  if (e.message === "fetch failed") {
    const why = e.cause instanceof Error ? ((e.cause as NodeJS.ErrnoException).code ?? e.cause.message) : "";
    return /redirect/i.test(why) ? "The address sends to another one. Use the final address." : `Couldn't reach the address${why ? ` (${why})` : ""}.`;
  }
  return e.message;
}
