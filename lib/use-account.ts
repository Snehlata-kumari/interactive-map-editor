import { useEffect, useState } from "react";
import type { SignedIn } from "./server/access";

/** One request per page load (app/api/me/route.ts). */
let request: Promise<SignedIn | null> | undefined;

/** Who is signed in; null on a site without sign-in, and while asking. */
export function useAccount(): SignedIn | null {
  const [user, setUser] = useState<SignedIn | null>(null);
  useEffect(() => {
    let isLive = true;
    (request ??= fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { user?: SignedIn | null } | null) => d?.user ?? null)
      .catch(() => null)).then((u) => isLive && setUser(u));
    return () => {
      isLive = false;
    };
  }, []);
  return user;
}

export async function signOut() {
  await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  // A full load on purpose: nothing of the signed-out session stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/sign-in");
}
