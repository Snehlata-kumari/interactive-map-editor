"use client";

import { useCallback, useEffect, useState } from "react";
import { editorStorage, isPublished } from "@/lib/browser-store";
import { publish, publishSetup } from "@/lib/publish";
import type { Project } from "@/lib/types";

/** "View on POC": whether the project has a page there, and sending it. */
export function usePoc(project: Project, say: (message: string, error?: boolean) => void) {
  // "View on POC": from then on, each save goes to its page there too.
  const [onPoc, setOnPoc] = useState(false);
  const [pocUrl, setPocUrl] = useState<string>();
  const [sending, setSending] = useState(false);
  useEffect(() => {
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
