/** What a server project can keep: images, scene videos, unit files. */
import { sniffMime } from "./file-inspect";

export const ASSET_TYPES: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", gif: "image/gif",
  svg: "image/svg+xml", pdf: "application/pdf", mp4: "video/mp4", webm: "video/webm", glb: "model/gltf-binary",
};
export const MAX_ASSET_BYTES = 200 * 1024 * 1024;

export const extensionOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";

/** The extension a file of this type gets; "" if it isn't one we keep. */
export const extensionFor = (mime: string) => Object.entries(ASSET_TYPES).find(([, type]) => type === mime)?.[0] ?? "";

/** The type to store and serve it as, or null: images and PDFs must really be
 *  what their first bytes say; videos and models go by their name. */
export function assetType(name: string, start: Uint8Array): string | null {
  const type = ASSET_TYPES[extensionOf(name)];
  if (!type) return null;
  if (type.startsWith("video/") || type === "model/gltf-binary") return type;
  const found = sniffMime(start);
  if (type === "application/pdf") return found === type ? type : null;
  return found && Object.values(ASSET_TYPES).includes(found) && found.startsWith("image/") ? found : null;
}

const SITE_FILE = new RegExp(`^/(projects|scenes)/[\\w\\-./ %]+\\.(${Object.keys(ASSET_TYPES).join("|")})$`, "i");

/** A file a POC site or dev project keeps under public/: the only addresses a
 *  server project may fetch to take a copy of. */
export const isSiteFile = (src: string) => SITE_FILE.test(src) && !src.includes("..");
