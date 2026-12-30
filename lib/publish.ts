/**
 * "View on POC" in the hosted editor: the project as saved in this browser goes
 * to the site's storage, with the files it uses, and the POC site shows it at
 * /preview/<id>. Later saves send it again, so that page follows along.
 */
import { baseOf, publishRecord, savePublishRecord, storedBlob } from "./browser-store";
import { forVisitors, toContract, toPreviewContract } from "./contract-adapter";
import { mapStrings, publishedName, publishId } from "./publish-id";
import type { Project } from "./types";

export interface PublishSetup {
  pocUrl?: string;
  ready: boolean;
  uploads: "blob" | "site";
}
let setup: Promise<PublishSetup> | undefined;
export const publishSetup = () =>
  (setup ??= fetch("/api/publish").then((r) => {
    if (!r.ok) throw new Error(`the server answered ${r.status}`);
    return r.json() as Promise<PublishSetup>;
  })).catch((e) => {
    setup = undefined;
    throw e;
  });

async function gzip(text: string): Promise<ArrayBuffer> {
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
}

/** Projects whose stored files were compared with ours since the page opened. */
const checked = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();

/** Sends the project; returns its page on the POC site. One at a time, in order. */
export function publish(project: Project, onStep: (text: string) => void = () => {}): Promise<string> {
  const run = queue.then(() => send(project, onStep));
  queue = run.catch(() => {});
  return run;
}

async function send(project: Project, onStep: (text: string) => void): Promise<string> {
  const { pocUrl, ready, uploads } = await publishSetup();
  if (!pocUrl) throw new Error("the POC site's address isn't set (POC_URL)");
  if (!ready) throw new Error("no storage is connected (Vercel → Storage → Blob)");
  const rec = await publishRecord(project);
  const id = await publishId(rec.key);

  // The contract's format: our edits written onto the full project it came from.
  const contract = project.contract ? forVisitors(toContract(project, await baseOf(project))) : toPreviewContract(project);
  const files = new Map<string, { src: string; blob: Blob }>();
  const used = new Set<string>();
  mapStrings(contract, (s) => (s.startsWith("local:") && used.add(s), s));
  const names = new Map<string, string>();
  for (const src of used) {
    const blob = await storedBlob(src);
    if (!blob) continue;
    const name = publishedName(src, blob.type);
    names.set(src, `/published/${id}/${name}`);
    files.set(name, { src, blob });
  }
  const json = await gzip(JSON.stringify(mapStrings(contract, (s) => names.get(s) ?? s)));

  const upload = async (list: string[]) => {
    let done = 0;
    const next = async (): Promise<void> => {
      const name = list.shift();
      if (!name) return;
      const f = files.get(name);
      if (f) await uploadFile(id, rec.key, name, f.blob, uploads);
      rec.files.add(name);
      onStep(`Sending files to the POC: ${++done} of ${total}`);
      return next();
    };
    const total = list.length;
    if (total) onStep(`Sending files to the POC: 0 of ${total}`);
    await Promise.all([next(), next(), next()]);
  };
  // Files first, so the page never shows a project whose pictures aren't there yet.
  await upload([...files.keys()].filter((n) => !rec.files.has(n)));
  const put = async (check: boolean) => {
    const res = await fetch(`/api/publish${check ? "?check=1" : ""}`, { method: "PUT", headers: { "X-Publish-Key": rec.key, "Content-Type": "application/gzip" }, body: json });
    const answer = (await res.json().catch(() => ({}))) as { missing?: string[]; error?: string };
    if (!res.ok) throw new Error(answer.error ?? `the server answered ${res.status}`);
    return answer.missing ?? [];
  };
  const missing = (await put(!checked.has(id))).filter((n) => files.has(n));
  if (missing.length) await upload(missing);
  checked.add(id);
  await savePublishRecord(rec);
  return `${pocUrl}/preview/${id}`;
}

async function uploadFile(id: string, key: string, name: string, blob: Blob, to: PublishSetup["uploads"]) {
  if (to === "blob") {
    const { upload } = await import("@vercel/blob/client");
    await upload(`published/${id}/media/${name}`, blob, { access: "private", handleUploadUrl: "/api/publish/upload", clientPayload: key, contentType: blob.type || undefined, multipart: blob.size > 50 * 1024 * 1024 });
    return;
  }
  const res = await fetch(`/api/publish/upload?name=${encodeURIComponent(name)}`, { method: "PUT", headers: { "X-Publish-Key": key, "Content-Type": blob.type }, body: blob });
  if (!res.ok) throw new Error(`“${name}” couldn't be sent`);
}
