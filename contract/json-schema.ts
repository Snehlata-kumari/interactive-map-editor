/** The contract as JSON Schema (draft 2020-12), for tools that don't run
 *  TypeScript (a backend, other repos). Written to project.schema.json by
 *  `npm run contract:schema`; contract:check fails while it is stale.
 *  (Template manifests belong to the editor repo.) */
import { z } from "zod";
import { Project } from "./schema.ts";
import { unitsOpenApi } from "./units-api.ts";
import { CONTRACT_VERSION } from "./version.ts";

const toSchema = (schema: z.ZodType, name: string, title: string) => ({
  ...z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" }),
  $id: `https://interactive-map.local/contract/${CONTRACT_VERSION}/${name}`,
  title: `${title}, contract ${CONTRACT_VERSION}`,
});

/** File name → its text, for every generated schema. */
export const jsonSchemaFiles = (): Record<string, string> => ({
  "project.schema.json": JSON.stringify(toSchema(Project, "project.schema.json", "Interactive map project"), null, 2) + "\n",
  "units-api.openapi.json": JSON.stringify(unitsOpenApi(), null, 2) + "\n",
});
