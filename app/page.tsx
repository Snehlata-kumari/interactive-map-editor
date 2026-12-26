import Link from "next/link";
import { redirect } from "next/navigation";
import { getProject } from "@/lib/project";
import { sceneHref } from "@/lib/scene-tree";

/** "/" opens the project's start scene (or the first scene, if the start
 *  scene was deleted). */
export default async function Home() {
  const project = await getProject();
  const start = project.scenes.find((s) => s.id === project.startScene) ?? project.scenes[0];
  if (!start) {
    return (
      <p className="p-8 text-on-fill">
        No scenes yet — open{" "}
        <Link href="/editor" className="underline underline-offset-2 hover:text-on-fill/80">
          /editor
        </Link>{" "}
        to add one.
      </p>
    );
  }
  redirect(sceneHref(start.id));
}
