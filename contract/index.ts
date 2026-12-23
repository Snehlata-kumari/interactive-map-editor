/** The project contract: schema, versions and validation. See README.md. */
export * from "./schema.ts";
export { CONTRACT_VERSION, majorOf, migrate } from "./version.ts";
export { DEFAULT_UI, UI_PRESETS, resolveUi, type ResolvedUi } from "./ui.ts";
export * from "./routes.ts";
export { BUILTIN_ICONS, BUILTIN_PREFIX, builtinName, iconSrc } from "./icons.ts";
export { readUnits, reportProblems, unitRefs, at, type LiveUnit, type UnitsReport } from "./units.ts";
export * from "./units-api.ts";
export { validateProject, type Issue } from "./validate.ts";
export { resolveProject, pickResource, expandMedia, unitData, lineage, isSlot, type Owner, type Pick, type UnitData } from "./resolve.ts";
