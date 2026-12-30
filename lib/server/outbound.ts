import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPrivateAddress } from "@/lib/unit-data";

/**
 * Why a deployed server may not call this address, or null. It calls addresses
 * people write, so: only hosts named in UNITS_API_HOSTS, never a private one.
 * Callers must not follow redirects (contract/units-fetch.ts doesn't).
 */
export async function outboundRefusal(url: URL): Promise<string | null> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // `npm run dev`: an API on this computer, such as the POC site's reference one.
  if (process.env.NODE_ENV === "development" && (host === "localhost" || host === "127.0.0.1")) return null;
  const allowed = (process.env.UNITS_API_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!allowed.includes(url.host.toLowerCase())) return `${url.host} isn't allowed. Add it to UNITS_API_HOSTS on the server`;
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!addresses.length) return `Couldn't find ${host}`;
  return addresses.some(isPrivateAddress) ? `${host} is a private address` : null;
}
