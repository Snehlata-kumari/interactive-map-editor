import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { ContractProject } from "@/contract/schema.ts";
import { fetchItems } from "@/contract/units-fetch.ts";
import { readUnits, reportProblems } from "@/contract/units.ts";
import { isPrivateAddress, statusOptions, type UnitValues } from "@/lib/unit-data";
import { tokenVariable, urlProblem } from "@/lib/units-setup";

/**
 * Reads a client's units API (the project's `dataSource.units`) from a
 * deployed server. It calls an address written in a project, so: only hosts
 * named in UNITS_API_HOSTS, never a private address, no redirects, and the
 * token is the one for that host.
 */
export type Synced = { units: ({ id: string } & UnitValues)[]; problems: string[] } | { error: string; status: number };

export const unitsApiOf = (p: ContractProject) => p.dataSource?.units?.url;

async function refusal(url: URL): Promise<string | null> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // `npm run dev`: an API on this computer, such as the POC site's reference one.
  if (process.env.NODE_ENV === "development" && (host === "localhost" || host === "127.0.0.1")) return null;
  const allowed = (process.env.UNITS_API_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(url.host.toLowerCase())) return `${url.host} isn't allowed. Add it to UNITS_API_HOSTS on the server`;
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!addresses.length) return `Couldn't find ${host}`;
  return addresses.some(isPrivateAddress) ? `${host} is a private address` : null;
}

export async function readClientUnits(p: ContractProject): Promise<Synced> {
  const source = p.dataSource?.units;
  if (!source?.url) return { error: "This project isn't connected to a units API. Connect it in the editor (Import → Connect API)", status: 409 };
  const wrong = urlProblem(source.url) ?? (await refusal(new URL(source.url)));
  if (wrong) return { error: wrong, status: 403 };

  const headers: Record<string, string> = {};
  if (source.auth && source.auth !== "none") {
    const token = process.env[tokenVariable(source.url)]?.trim();
    if (!token) return { error: `The API's token is missing: set ${tokenVariable(source.url)} on the server`, status: 503 };
    if (source.auth === "bearer") headers.Authorization = `Bearer ${token}`;
    else headers[source.header ?? "X-API-Key"] = token;
  }
  let items: unknown[];
  try {
    items = await fetchItems({ url: source.url, list: source.list, paging: source.paging }, headers);
  } catch (e) {
    console.error("[units-sync]", (e as Error).message);
    return { error: "The units API couldn't be read", status: 502 };
  }
  const { units, report } = readUnits(p, source, items);
  const statuses = statusOptions(p);
  // Only what the API is set to fill: a price typed here isn't cleared by an API without prices.
  const filled = (name: string) => Object.hasOwn(source.fields, name);
  return {
    units: units.map((u) => ({
      id: u.id,
      ...(filled("status") && { status: statuses.find((s) => s.value === u.categories.status)?.label ?? u.categories.status ?? null }),
      // Held back or not sent: back to what was published.
      ...(filled("price") && { price: u.values.price ?? null }),
      ...(filled("area") && { area: u.values.area ?? null }),
    })),
    problems: reportProblems(report),
  };
}
