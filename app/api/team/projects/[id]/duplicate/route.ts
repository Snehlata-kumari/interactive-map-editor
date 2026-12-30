import { record } from "@/lib/server/activity";
import { duplicateProject } from "@/lib/server/duplicate";
import { gate } from "@/lib/server/gate";
import { tooMany } from "@/lib/server/limits";
import { findProject } from "@/lib/server/team-projects";

export const maxDuration = 300; // every picture is copied

/** POST → { id }: the signed-in person's own copy of the project. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { refused, user } = await gate(request, { account: true });
  if (refused) return refused;
  const { id } = await params;
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) return found;
  const limited = await tooMany("duplicate", user!.id);
  if (limited) return limited;
  try {
    const made = await duplicateProject(id, user!.id);
    if ("error" in made) return Response.json({ error: made.error, code: made.status }, { status: made.status });
    await record(user!, "duplicated", made.id, { detail: `From “${found.title}”` });
    return Response.json(made, { status: 201 });
  } catch (e) {
    console.error("[duplicate]", e);
    return Response.json({ error: "Copying failed. Try again", code: 502 }, { status: 502 });
  }
}
