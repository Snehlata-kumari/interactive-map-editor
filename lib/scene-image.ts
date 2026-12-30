import { editorStorage, imageUrl, storeImage } from "@/lib/browser-store";
import { inspectFile } from "@/lib/file-inspect";
import { uploadAsset } from "@/lib/team-client";

/** Uploads an image into public/scenes/ (dev API) — or, in the hosted
 *  editor, stores it in this browser — and measures it. */
export async function uploadImage(file: File): Promise<{ src: string; width: number; height: number }> {
  if (editorStorage() === "browser") {
    if (!file.type.startsWith("image/")) throw new Error("Unsupported image type");
    const src = await storeImage(file, file.name);
    return { src, ...(await measure(imageUrl(src))) };
  }
  if (editorStorage() === "server") {
    const src = await uploadAsset(file);
    return { src, ...(await measure(src)) };
  }
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return { src: data.src, ...(await measure(`${data.src}?v=${Date.now()}`)) };
}

/** Uploads a scene video (MP4 / WebM) the same way as uploadImage; returns its src. */
export async function uploadVideo(file: File): Promise<string> {
  if (!/^video\/(mp4|webm)$/.test(file.type)) throw new Error("Use an MP4 or WebM video");
  if (editorStorage() === "browser") return storeImage(file, file.name);
  if (editorStorage() === "server") return uploadAsset(file);
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return `${data.src}?v=${Date.now()}`;
}

/** Stores a client's file for units (plan, photo, cutsheet…): in public/units/<project>/, or in this browser. */
export async function uploadUnitFile(file: File, project: string): Promise<string> {
  if (editorStorage() === "browser") {
    const { mime, problem } = await inspectFile(file);
    if (problem || (/\.pdf$/i.test(file.name) && mime !== "application/pdf")) throw new Error("Not a readable file of its type");
    return storeImage(file.type ? file : new File([file], file.name, { type: mime }), file.name);
  }
  if (editorStorage() === "server") return uploadAsset(file);
  const body = new FormData();
  body.append("units", project);
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = (await res.json()) as { src?: string; error?: string };
  if (!res.ok || !data.src) throw new Error(data.error ?? "Upload failed");
  return data.src;
}

const measure = (url: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Uploaded file isn't a readable image"));
    img.src = url;
  });

export const slugify = (s: string) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "scene";

/** Steps a new orbit video turns in: about 24 a second, at most this many. */
const MAX_ORBIT_FRAMES = 360;

/** Opens a video file in this browser for `read`, at its first frame. */
async function withVideo<T>(file: File, read: (v: HTMLVideoElement) => Promise<T>): Promise<T> {
  if (!/^video\/(mp4|webm)$/.test(file.type)) throw new Error("Use an MP4 or WebM video");
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise<void>((resolve, reject) => {
      v.addEventListener("loadeddata", () => resolve(), { once: true });
      v.addEventListener("error", () => reject(new Error("This browser can't read that video")), { once: true });
    });
    return await read(v);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Puts a turning video at frame 0 as OrbitVideo shows it (the middle of the first step); returns its steps. */
async function toFirstStep(v: HTMLVideoElement): Promise<number> {
  const frames = Math.min(MAX_ORBIT_FRAMES, Math.max(2, Math.round(v.duration * 24)));
  await new Promise<void>((resolve) => {
    v.addEventListener("seeked", () => resolve(), { once: true });
    v.currentTime = (0.5 / frames) * v.duration;
  });
  return frames;
}

/** The frame a video shows now, as a picture file (at most `maxWidth` wide). */
async function frameOf(v: HTMLVideoElement, file: File, maxWidth = Infinity): Promise<File> {
  const scale = Math.min(1, maxWidth / v.videoWidth);
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(v.videoWidth * scale), height: Math.round(v.videoHeight * scale) });
  canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("Couldn't take the video's first frame");
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + "-frame-0.jpg", { type: "image/jpeg" });
}

/** A video's first frame as a picture, for a draft's file; a turning one's also says how many steps it turns in. */
export const readStill = (file: File, turning: boolean): Promise<{ still: File; width: number; height: number; frames?: number }> =>
  withVideo(file, async (v) => {
    const frames = turning ? await toFirstStep(v) : undefined;
    return { still: await frameOf(v, file), width: v.videoWidth, height: v.videoHeight, frames };
  });

/** A clip played over a scene (day, night): uploads it and its first frame, the picture on its card. */
export const uploadFilm = (file: File): Promise<{ video: string; poster: string }> =>
  withVideo(file, async (v) => {
    const still = await frameOf(v, file, 1280);
    const [video, poster] = await Promise.all([uploadVideo(file), uploadImage(still)]);
    return { video, poster: poster.src };
  });

/**
 * A turning-building video (orbit scene, no measured building): uploads it and
 * its first frame (as shown at frame 0, the scene image shapes are traced on).
 * The video is read in this browser, so it never leaves it unless uploaded.
 */
export async function uploadOrbitVideo(file: File): Promise<{ video: string; frames: number; image: string; width: number; height: number }> {
  return withVideo(file, async (v) => {
    const frames = await toFirstStep(v);
    const first = await frameOf(v, file);
    const [video, still] = await Promise.all([uploadVideo(file), uploadImage(first)]);
    return { video, frames, image: still.src, width: still.width, height: still.height };
  });
}
