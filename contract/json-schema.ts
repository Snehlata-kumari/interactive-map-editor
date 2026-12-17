/** The contract as JSON Schema (draft 2020-12), for tools that don't run
 *  TypeScript (a backend, other repos). Written to project.schema.json and
 *  template.schema.json by `npm run contract:schema`; contract:check fails
 *  while either file is stale. */
import { z } from "zod";
import { Project } from "./schema.ts";
import { TemplateManifest } from "./template.ts";
import { CONTRACT_VERSION } from "./version.ts";

const toSchema = (schema: z.ZodType, name: string, title: string) => ({
  ...z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" }),
  $id: `https://interactive-map.local/contract/${CONTRACT_VERSION}/${name}`,
  title: `${title}, contract ${CONTRACT_VERSION}`,
});

/** File name → its text, for every generated schema. */
export const jsonSchemaFiles = (): Record<string, string> => ({
  "project.schema.json": JSON.stringify(toSchema(Project, "project.schema.json", "Interactive map project"), null, 2) + "\n",
  "template.schema.json": JSON.stringify(toSchema(TemplateManifest, "template.schema.json", "Interactive map template manifest"), null, 2) + "\n",
});
