/**
 * Contract versions. A file without `schemaVersion` is version 0 (the format
 * before the contract existed); `migrate` brings any older file up to
 * CONTRACT_VERSION in memory. Adding an optional field = a minor version;
 * anything else = a major version, with a step added to STEPS.
 */
export const CONTRACT_VERSION = "1.2.0";

export const majorOf = (version: string | undefined) => (version ? Number(version.split(".")[0]) : 0);

type Json = Record<string, unknown>;

/** One step per major version: from (key) → key + 1. */
const STEPS: Record<number, (project: Json) => Json> = {
  // 0 → 1: purely additive, so a version-0 file only gains its version.
  0: (project) => ({ ...project, schemaVersion: "1.0.0" }),
};

/** The file brought up to CONTRACT_VERSION, without touching the input.
 *  Throws for a file written for a newer contract than this code knows. */
export function migrate(json: unknown): Json {
  let project: Json = json && typeof json === "object" && !Array.isArray(json) ? { ...(json as Json) } : {};
  const current = majorOf(CONTRACT_VERSION);
  let major = majorOf(typeof project.schemaVersion === "string" ? project.schemaVersion : undefined);
  if (major > current) throw new Error(`This file is for contract ${project.schemaVersion}; this app reads up to ${CONTRACT_VERSION}. Update the app.`);
  while (major < current) {
    project = STEPS[major](project);
    major++;
  }
  return project;
}
