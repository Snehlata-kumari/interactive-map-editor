import { NextResponse, type NextRequest } from "next/server";
import { checkEditorAuth } from "@/lib/editor-auth";

export async function proxy(request: NextRequest) {
  const result = await checkEditorAuth(request.headers.get("authorization"), process.env.EDITOR_PASSWORD, process.env.NODE_ENV === "development");
  if (result === "ok") return NextResponse.next();
  if (result === "unset") return NextResponse.json({ error: "This is switched off until the site has a team password (EDITOR_PASSWORD)" }, { status: 503 });
  return NextResponse.json({ error: "The team password is needed for this" }, { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Map editor", charset="UTF-8"' } });
}

/** A new route that writes or spends on a deployed site belongs here. */
export const config = { matcher: ["/api/publish/:path*", "/api/generate/:path*", "/api/import-facilities"] };
