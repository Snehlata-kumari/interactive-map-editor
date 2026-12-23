/**
 * What an uploaded file really is, in the browser (the hosted editor checks
 * uploads itself; in dev the server does it with sharp, app/api/drafts/[id]/files).
 * The type comes from the first bytes where it can (a browser's guess from
 * the file name can be empty or wrong); the declared one is kept only for
 * videos and models. Images also give their size in pixels.
 */
export interface Inspected {
  mime: string;
  width?: number;
  height?: number;
  /** Set when it claims to be an image but can't be read as one. */
  problem?: string;
}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** The type from the file's first bytes, if it is one we recognise. */
export function sniffMime(b: Uint8Array): string | undefined {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG") return "image/png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (ascii(b, 0, 4) === "GIF8") return "image/gif";
  if (ascii(b, 4, 8) === "ftyp" && /^(avif|avis|mif1)$/.test(ascii(b, 8, 12))) return "image/avif";
  if (ascii(b, 4, 8) === "ftyp" && /^(heic|heix)$/.test(ascii(b, 8, 12))) return "image/heic";
  if (ascii(b, 0, 4) === "II*\0" || ascii(b, 0, 4) === "MM\0*") return "image/tiff";
  if (ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  const head = new TextDecoder().decode(b.subarray(0, 1024)).trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return undefined;
}

/** An image's size in pixels, as the browser decodes it (undefined if it can't). */
function imageSize(file: Blob): Promise<{ width: number; height: number } | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : undefined);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    img.src = url;
  });
}

export async function inspectFile(file: File): Promise<Inspected> {
  const sniffed = sniffMime(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
  const mime = sniffed ?? (file.type && !file.type.startsWith("image/") && file.type !== "application/pdf" ? file.type : "application/octet-stream");
  if (!sniffed && file.type.startsWith("image/")) return { mime, problem: `“${file.name}” isn't a readable image` };
  if (!sniffed?.startsWith("image/")) return { mime };
  // TIFF: browsers don't show it, so it has no size here (the server's sharp reads it).
  const size = sniffed === "image/tiff" ? undefined : await imageSize(new Blob([file], { type: sniffed }));
  if (!size && sniffed !== "image/tiff") return { mime, problem: `“${file.name}” isn't a readable image` };
  return { mime, ...size };
}
