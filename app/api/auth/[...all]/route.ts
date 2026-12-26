import { toNextJsHandler } from "better-auth/next-js";
import { accountsConfigured } from "@/lib/server/access";
import { auth } from "@/lib/server/auth";

/** Sign-in, sign-out and Google's way back (Better Auth). Public. */
const off = () => Response.json({ error: "Sign-in isn't set up on this site" }, { status: 503 });
const handle = (method: "GET" | "POST") => (request: Request) => (accountsConfigured(process.env) ? toNextJsHandler(auth())[method](request) : off());

export const GET = handle("GET");
export const POST = handle("POST");
