import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { accountsConfigured, decide, type Need, type SignedIn } from "./access";
import { signedIn } from "./auth";

/**
 * Every route under app/api that isn't public starts with this (checked by
 * tests/sign-in.test.mts), and every editor page calls requireUser().
 */
const site = () => ({ accounts: accountsConfigured(process.env), dev: process.env.NODE_ENV === "development" });

const MESSAGE = {
  401: "Sign in to do this",
  403: "Your account isn't allowed to do this",
  503: "This is switched off until sign-in is set up on this site",
} as const;

/** The refusal to send back, or the person (null where there is no sign-in). */
export async function gate(request: Request, need: Need = {}): Promise<{ refused: Response; user: null } | { refused: null; user: SignedIn | null }> {
  const where = site();
  const user = where.accounts ? await signedIn(request.headers) : null;
  const status = decide(where, user, need);
  if (status === 200) return { refused: null, user };
  return { refused: Response.json({ error: MESSAGE[status], code: status }, { status }), user: null };
}

/** For a page: the signed-in person, or away to sign in and back to `path`. */
export async function requireUser(path: string, need: Need = {}): Promise<SignedIn | null> {
  await connection(); // the answer depends on the request, never built ahead
  const where = site();
  const user = where.accounts ? await signedIn(await headers()) : null;
  const status = decide(where, user, need);
  // "/editor" is the way in, not a page to come back to: signing in opens the projects.
  if (status === 401) redirect(path === "/editor" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(path)}`);
  if (status === 403) redirect(user?.disabled ? "/sign-in?error=disabled" : "/editor");
  if (status === 503) redirect("/editor");
  return user;
}
