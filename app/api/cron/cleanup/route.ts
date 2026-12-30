import { timingSafeEqual } from "node:crypto";
import { cleanup } from "@/lib/server/cleanup";
import { db } from "@/lib/server/db";

export const maxDuration = 300;

/** Run daily by vercel.json's cron, which sends `Authorization: Bearer <CRON_SECRET>`. */
export async function GET(request: Request) {
  if (!hasCronSecret(request)) return Response.json({ error: "Not allowed", code: 401 }, { status: 401 });
  if (!db()) return Response.json({ error: "No database", code: 503 }, { status: 503 });
  return Response.json({ removed: await cleanup() });
}

function hasCronSecret(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}
