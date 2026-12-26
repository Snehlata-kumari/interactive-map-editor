import "server-only";
import type { ContractProject } from "@/contract/schema.ts";
import { fetchItems } from "@/contract/units-fetch.ts";
import { readUnits, reportProblems } from "@/contract/units.ts";
import { statusOptions, type UnitValues } from "@/lib/unit-data";
import { tokenVariable, urlProblem } from "@/lib/units-setup";
import { outboundRefusal } from "./outbound";

/**
 * Reads a client's units API (the project's `dataSource.units`) from a
 * deployed server. The address is written in a project, so outbound.ts says
 * whether it may be called; the token is the one for that host.
 */
export type Synced = { units: ({ id: string } & UnitValues)[]; problems: string[] } | { error: string; status: number };

export const unitsApiOf = (p: ContractProject) => p.dataSource?.units?.url;

export async function readClientUnits(p: ContractProject): Promise<Synced> {
  const source = p.dataSource?.units;
  if (!source?.url) return { error: "This project isn't connected to a units API. Connect it in the editor (Import → Connect API)", status: 409 };
  const wrong = urlProblem(source.url) ?? (await outboundRefusal(new URL(source.url)));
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
