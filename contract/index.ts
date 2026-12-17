/** The project contract: schema, versions and validation. See README.md. */
export * from "./schema.ts";
export { CONTRACT_VERSION, majorOf, migrate } from "./version.ts";
export { validateProject, type Issue } from "./validate.ts";
export { resolveProject, pickResource, expandMedia, unitData, lineage, isSlot, type Owner, type Pick, type UnitData } from "./resolve.ts";
export {
  FEATURES,
  FEATURE_IDS,
  TemplateManifest,
  validateAgainstTemplate,
  validateTemplate,
  type ContractTemplate,
  type FeatureId,
} from "./template.ts";
