/**
 * The Units API standard, version 1: what a client's API answers so their
 * units show on the map with no custom work. The guide is the editor repo's
 * client-kit/UNITS-API.md; units-api.openapi.json is generated from here
 * (npm run contract:schema). A client whose API differs can still be
 * connected by describing it in `dataSource` (schema.ts).
 *
 *   GET {base}/v1/projects/{projectId}/units?page=1&pageSize=200
 *   Authorization: Bearer <token>
 */
import { z } from "zod";
import type { ContractDataField, ContractProject, ContractUnitsSource } from "./schema.ts";

export const UNITS_API_VERSION = "1.0";
export const PAGE_SIZE = { default: 200, max: 500 } as const;

/** Every status there is. Which ones visitors see is the project's choice. */
export const UNIT_STATUSES = ["available", "reserved", "booked", "sold", "blocked", "unreleased"] as const;
export const UNIT_KINDS = ["apartment", "villa", "townhouse", "plot", "retail", "office"] as const;

const Code = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use a lower-case code, e.g. 2br or type-3");
/** Letters, digits, "-", "_" and "." only: it is also used in file names. */
export const UnitId = z.string().regex(/^[A-Za-z0-9]+([-_.][A-Za-z0-9]+)*$/, "use letters, digits, - _ and . only").max(64);
const Area = z.number().nonnegative().nullable().optional();
const Count = z.number().int().nonnegative().nullable().optional();
const When = z.iso.datetime({ offset: true });

export const ApiUnit = z
  .object({
    id: UnitId.describe("The unit's ID everywhere: on the map, in the spreadsheet and in file names. Never reused or changed."),
    name: z.string().min(1).optional().describe("Shown to visitors. Default: the ID."),
    kind: z.enum(UNIT_KINDS),
    type: Code.describe("The layout: studio, 1br, 2br, penthouse, villa-4br…"),
    status: z.enum(UNIT_STATUSES),
    price: z.number().positive().nullable().describe("In the response's currency. null = not published: never send a price visitors may not see."),
    location: z.record(z.string(), z.union([z.string(), z.number()]).nullable()).optional().describe("Where it is, by level: cluster, building, floor…"),
    bedrooms: Count,
    bathrooms: Count,
    parking: Count,
    areas: z
      .object({ total: Area, interior: Area, balcony: Area, plot: Area, gfa: Area })
      .optional()
      .describe("In the response's areaUnit."),
    attributes: z.record(Code, z.union([z.string(), z.number(), z.boolean()]).nullable()).optional().describe("Anything else worth a filter or a line: view, facade, furnishing…"),
    updatedAt: When.optional(),
  })
  .meta({ id: "Unit" });

export const UnitsResponse = z
  .object({
    apiVersion: z.string().regex(/^1\.\d+$/, 'must be "1.x"'),
    projectId: z.string().min(1),
    currency: z.string().regex(/^[A-Z]{3}$/, "use an ISO 4217 code, e.g. AED"),
    areaUnit: z.enum(["sqm", "sqft"]),
    updatedAt: When.describe("When any unit last changed."),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive().max(PAGE_SIZE.max),
    total: z.number().int().nonnegative().describe("Units in the project, all pages together."),
    units: z.array(ApiUnit),
  })
  .meta({ id: "UnitsResponse" });

export const ApiError = z
  .object({ error: z.object({ code: z.enum(["bad_request", "unauthorized", "not_found", "rate_limited", "internal"]), message: z.string() }) })
  .meta({ id: "Error" });

export type UnitsApiUnit = z.infer<typeof ApiUnit>;
export type UnitsApiResponse = z.infer<typeof UnitsResponse>;

/** One response's problems, by unit ID. Unknown extra fields are allowed. */
export function checkUnitsResponse(json: unknown): string[] {
  const parsed = UnitsResponse.safeParse(json);
  const units = json && typeof json === "object" && "units" in json && Array.isArray(json.units) ? (json.units as unknown[]) : [];
  const out = parsed.success
    ? []
    : parsed.error.issues.map((i) => {
        const [list, n, ...rest] = i.path;
        const unit = list === "units" && typeof n === "number" ? units[n] : undefined;
        const id = unit && typeof unit === "object" && "id" in unit ? String(unit.id) : undefined;
        return `${unit !== undefined ? `unit ${id ? `"${id}"` : `#${Number(n) + 1}`}${rest.length ? ` ${rest.join(".")}` : ""}` : i.path.join(".") || "response"}: ${i.message}`;
      });
  if (parsed.success) {
    const { pageSize, units: list } = parsed.data;
    if (list.length > pageSize) out.push(`units: ${list.length} on a page of ${pageSize}`);
  }
  return out;
}

/** Project fields under names the standard has; anything else is looked for in `attributes`. */
const FROM: Record<string, string> = {
  status: "status", type: "type", kind: "kind", price: "price", floor: "location.floor",
  bedrooms: "bedrooms", bathrooms: "bathrooms", parking: "parking",
  area: "areas.total", interior: "areas.interior", balcony: "areas.balcony", plot: "areas.plot", gfa: "areas.gfa",
};

/** The `dataSource.units` of a project whose client follows the standard: its
 *  own fields, no address (the server's environment has it). */
export function standardSource(p: Pick<ContractProject, "categories" | "values">, skip: string[] = []): ContractUnitsSource {
  const fields: Record<string, ContractDataField> = {};
  for (const id of [...Object.keys(p.categories ?? {}), ...Object.keys(p.values ?? {})]) if (!skip.includes(id)) fields[id] = { from: FROM[id] ?? `attributes.${id}` };
  return { auth: "bearer", list: "units", paging: { type: "page", param: "page", sizeParam: "pageSize", size: PAGE_SIZE.default }, matchBy: "id", link: "id", fields };
}

/** The standard as an OpenAPI 3.1 document. */
export function unitsOpenApi() {
  const schema = (s: z.ZodType) => {
    const out: Record<string, unknown> = z.toJSONSchema(s, { target: "draft-2020-12", io: "input" });
    delete out.$schema;
    return out;
  };
  // Inline the unit once as a component, so both schemas can refer to it.
  const { $defs, ...response } = schema(UnitsResponse) as { $defs?: Record<string, unknown> } & Record<string, unknown>;
  const refs = <T,>(node: T): T => JSON.parse(JSON.stringify(node).replaceAll("#/$defs/", "#/components/schemas/")) as T;
  const unit = $defs?.Unit ?? schema(ApiUnit);
  const problem = (description: string) => ({ description, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });
  return {
    openapi: "3.1.0",
    info: { title: "Units API", version: UNITS_API_VERSION, description: "What a client's API answers so their units show live on the interactive map." },
    servers: [{ url: "https://api.example.com" }],
    security: [{ token: [] }],
    paths: {
      "/v1/projects/{projectId}/units": {
        get: {
          operationId: "listUnits",
          summary: "Every unit of a project, page by page",
          parameters: [
            { name: "projectId", in: "path", required: true, schema: { type: "string" } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
            { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: PAGE_SIZE.max, default: PAGE_SIZE.default } },
          ],
          responses: {
            200: { description: "One page of units, in a stable order. A page past the end has no units.", content: { "application/json": { schema: { $ref: "#/components/schemas/UnitsResponse" } } } },
            400: problem("A page or pageSize that isn't valid"),
            401: problem("No token, or a wrong one"),
            404: problem("No such project"),
            429: problem("Too many requests; Retry-After says when to come back"),
            500: problem("Something failed. The map keeps showing the last good answer"),
          },
        },
      },
    },
    components: {
      securitySchemes: { token: { type: "http", scheme: "bearer" } },
      schemas: { Unit: refs(unit), UnitsResponse: refs(response), Error: schema(ApiError) },
    },
  };
}
