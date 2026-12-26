import { scenePaths, sceneSvg } from "@/lib/svg-export";
import type { Scene } from "@/lib/types";

export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

/** Copy / download of the open scene. `blocked` says (and tells the user) that results still wait to be added. */
export function sceneExports(scene: Scene | undefined, say: (message: string, error?: boolean) => void, blocked: () => boolean) {
  const copy = async (data: unknown, what: string) => {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    say(`Copied ${what} to the clipboard`);
  };

  // ---- Exports: every area as an SVG path (in the image's pixels) ----
  const copyPaths = () => {
    if (blocked() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    copy(scenePaths(scene), `${scene.shapes.length} SVG paths`);
  };
  const downloadSvg = () => {
    if (blocked() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    const url = URL.createObjectURL(new Blob([sceneSvg(scene)], { type: "image/svg+xml" }));
    Object.assign(document.createElement("a"), { href: url, download: `${scene.id}-areas.svg` }).click();
    URL.revokeObjectURL(url);
  };
  const downloadPathsJson = () => {
    if (blocked() || !scene) return;
    if (!scene.shapes.length) return say("No areas yet — draw one first (Polygon, P)", true);
    download(`${scene.id}-paths.json`, scenePaths(scene));
  };
  return { copy, copyPaths, downloadSvg, downloadPathsJson };
}
