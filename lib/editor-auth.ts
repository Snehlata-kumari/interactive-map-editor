/** The team password in front of the routes that store files or run heavy work
 *  on a deployed site (proxy.ts). HTTP Basic: the browser asks for it itself
 *  and sends it with the editor's requests; any user name. Pure. */
export async function checkEditorAuth(header: string | null, password: string | undefined, dev: boolean): Promise<"ok" | "denied" | "unset"> {
  if (!password) return dev ? "ok" : "unset"; // deployed without one: closed, not open
  const [scheme, value] = header?.split(" ") ?? [];
  if (scheme !== "Basic" || !value) return "denied";
  let given: string;
  try {
    const text = new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)));
    given = text.slice(text.indexOf(":") + 1);
  } catch {
    return "denied";
  }
  // Compared as hashes, so the time taken says nothing about the password.
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(given), hash(password)]);
  return a.every((byte, i) => byte === b[i]) ? "ok" : "denied";
}
