"use client";

import { useCallback, useEffect, useState } from "react";
import { editorStorage, isPublished } from "@/lib/browser-store";
import { publish, publishSetup } from "@/lib/publish";
import type { Project } from "@/lib/types";

/** "View on POC", for work kept in this browser or in the repo's files: whether
 *  the project has a page there, and sending it. Server projects are published
 *  from their own page instead (/projects/<id>/publish). */
export function usePoc(project: Project, say: (message: string, error?: boolean) => void) {
  // From then on, each save goes to its page there too.
  const [onPoc, setOnPoc] = useState(false);
  const [pocUrl, setPocUrl] = useState<string>();
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (editorStorage() === "server") return;
    publishSetup().then((s) => setPocUrl(s.pocUrl), () => {});
    if (editorStorage() === "browser") isPublished().then(setOnPoc, () => {});
  }, []);
  const sendToPoc = useCallback(
    async (done: string) => {
      setSending(true);
      try {
        const url = await publish(project, say);
        setOnPoc(true);
        say(done);
        return url;
      } catch (e) {
        say(`Saved in this browser, but not on the POC: ${(e as Error).message}`, true);
        throw e;
      } finally {
        setSending(false);
      }
    },
    [project, say],
  );
  return { onPoc, pocUrl, sending, sendToPoc };
}
