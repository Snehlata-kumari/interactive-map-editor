/**
 * Reads a client's units API as `dataSource.units` says: the site's server
 * and the editor's "Connect API" test use this same code, so what the test
 * shows is what the site gets. For servers only: `headers` hold the token.
 */
import type { ContractUnitsSource } from "./schema.ts";
import { at } from "./units.ts";

const TIMEOUT_MS = 15_000;
/** More pages than this is a mistake in the settings, not a list. */
const MAX_PAGES = 200;

/** One answer of the API, parsed. */
export async function fetchPage(url: URL, headers: Record<string, string> = {}): Promise<unknown> {
  // Never follow a redirect: it could carry an API-key header to another host.
  const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  // The path only: a query string may hold something private.
  if (!res.ok) throw new Error(`units API: ${url.origin}${url.pathname} answered ${res.status}`);
  return res.json();
}

/** Every item of the list, page by page. An incomplete list is an error:
 *  units missing from it would look like units the client doesn't have. */
export async function fetchItems(source: Pick<ContractUnitsSource, "list" | "paging"> & { url: string }, headers: Record<string, string> = {}): Promise<unknown[]> {
  const { paging, list } = source;
  const first = new URL(source.url);
  const read = async (url: URL) => {
    const json = await fetchPage(url, headers);
    const items = at(json, list);
    if (!Array.isArray(items)) throw new Error(`units API: no list at ${list ? `"${list}"` : "the top of the response"}`);
    return { json, items: items as unknown[] };
  };
  if (!paging) return (await read(first)).items;

  const all: unknown[] = [];
  const seen = new Set<string>();
  let url: URL | undefined = first;
  let page = paging.type === "page" ? (paging.start ?? 1) : 0;
  for (let n = 0; n < MAX_PAGES; n++) {
    if (paging.type !== "next") {
      url = new URL(first);
      url.searchParams.set(paging.param, String(paging.type === "page" ? page++ : all.length));
      if (paging.sizeParam && paging.size) url.searchParams.set(paging.sizeParam, String(paging.size));
    }
    const { json, items } = await read(url!);
    if (!items.length) return all;
    // The same page again: the API ignores the setting, so this never ends.
    const print = JSON.stringify(items);
    if (seen.has(print)) throw new Error("units API: sent the same page twice; check dataSource.units.paging");
    seen.add(print);
    all.push(...items);
    if (paging.type === "next") {
      const next = at(json, paging.path);
      if (typeof next !== "string" || !next) return all;
      const to: URL = new URL(next, url);
      if (to.origin !== first.origin) throw new Error(`units API: the next page is on another host (${to.origin})`);
      url = to;
    } else if (paging.size && items.length < paging.size) return all;
  }
  throw new Error(`units API: more than ${MAX_PAGES} pages; check dataSource.units.paging`);
}
