import "server-only";
import sharp from "sharp";
import { fileIssue } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";

const IMAGE_MIME: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", heif: "image/avif", gif: "image/gif", svg: "image/svg+xml", tiff: "image/tiff" };

/**
 * What an uploaded draft file is, checked against the template's rules for its
 * asset (both draft upload routes). The type is read from the bytes where we
 * can (a browser's or curl's guess can be empty or wrong); the declared one is
 * kept only for videos and models.
 */
export async function inspectDraftFile(asset: ContractTemplate["assets"][number], data: Buffer, name: string, declared: string, bytes = data.length): Promise<{ error: string } | { mime: string; width?: number; height?: number }> {
  const meta = await sharp(data, { limitInputPixels: false }).metadata().catch(() => null);
  // HEIC (iPhone photos) is "heif" too, but browsers don't show it.
  const sniffed = meta?.format === "heif" && meta.compression !== "av1" ? "image/heic" : meta?.format ? IMAGE_MIME[meta.format] : data.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : undefined;
  const mime = sniffed ?? (declared && !declared.startsWith("image/") && declared !== "application/pdf" ? declared : "application/octet-stream");
  if (!sniffed && declared.startsWith("image/")) return { error: `“${name}” isn't a readable image` };
  const problem = fileIssue(asset, { mime, bytes });
  if (problem) return { error: `${asset.label}: ${problem}` };
  const isImage = sniffed?.startsWith("image/");
  return { mime, width: isImage ? meta?.width : undefined, height: isImage ? meta?.height : undefined };
}
