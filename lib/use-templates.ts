"use client";

import { useEffect, useState } from "react";
import type { ContractTemplate } from "@/lib/templates/manifest";
import type { ContractProject } from "@/contract/schema.ts";
import { isContractProject } from "./contract-adapter";
import { editorStorage, serverProject } from "./browser-store";

/** One request per page load (app/api/templates/route.ts). */
let request: Promise<ContractTemplate[]> | undefined;

const load = () =>
  (request ??= fetch("/api/templates")
    .then((r) => (r.ok ? (r.json() as Promise<ContractTemplate[]>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .catch((error: unknown) => {
      request = undefined; // let a later panel try again
      throw error;
    }));

/**
 * The open project's file as stored, when the editor saves to files and it is
 * in the contract's format (GET /api/projects/current?format=contract): what
 * the template checks apply the edits to; a server project's is the data its
 * `baseId` names. Undefined while loading or when
 * there is none (the browser editor). Read once: edits since are applied on
 * top, so a later save doesn't make it wrong.
 */
export function useStoredContract(baseId?: string): { base?: ContractProject; loading: boolean } {
  const mode = editorStorage();
  const url =
    mode === "files"
      ? "/api/projects/current?format=contract"
      : mode === "server" && baseId
        ? `/api/team/projects/${serverProject().id}/base?id=${encodeURIComponent(baseId)}`
        : "";
  const [state, setState] = useState<{ base?: ContractProject; loading: boolean }>({ loading: !!url });
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<unknown>) : undefined))
      .catch(() => undefined)
      .then((json) => live && setState({ base: isContractProject(json) ? json : undefined, loading: false }));
    return () => {
      live = false;
    };
  }, [url]);
  return state;
}

/** The project templates (undefined while loading, [] when they can't be read). */
export function useTemplates(): ContractTemplate[] | undefined {
  const [templates, setTemplates] = useState<ContractTemplate[]>();
  useEffect(() => {
    let live = true;
    load()
      .then((t) => live && setTemplates(t))
      .catch(() => live && setTemplates([]));
    return () => {
      live = false;
    };
  }, []);
  return templates;
}
