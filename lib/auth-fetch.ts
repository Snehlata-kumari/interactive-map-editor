/** POST to the sign-in library (app/api/auth), with its refusals in plain words. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
  EMAIL_NOT_VERIFIED: "Confirm your email first. We've sent you a new link.",
  INVALID_PASSWORD: "Your current password is wrong.",
  INVALID_ORIGIN: "Sign-in doesn't work from this address. Open the site at its own address (on your computer, include the port, such as localhost:3001).",
  WEAK_PASSWORD: "Use upper and lower case letters, a number and a symbol.",
  PASSWORD_TOO_SHORT: "Use a longer password.",
  PASSWORD_TOO_LONG: "Use a shorter password.",
  INVALID_NAME: "Enter your name (up to 100 characters).",
  LAST_ADMIN: "You're the only admin. Make someone else an admin first.",
  OWNS_PROJECTS: "You own projects. Hand them to someone else, or delete them, first.",
  INVALID_CODE: "That code is wrong or has expired.",
  INVALID_BACKUP_CODE: "That backup code is wrong or already used.",
  INVALID_TWO_FACTOR_COOKIE: "That took too long. Sign in again.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Too many wrong codes. Sign in again.",
  ACCOUNT_TEMPORARILY_LOCKED: "Too many wrong codes. Try again later.",
  INVALID_TOKEN: "This link has expired. Ask for a new one.",
  FAILED_TO_CREATE_USER: "That address can't sign up here. Ask an admin of this editor to invite it.",
  FAILED_TO_CREATE_SESSION: "This account can't sign in. Ask an admin of this editor.",
};

interface Answer {
  url?: string;
  /** Sign-in: the password was right, now the authenticator code. */
  twoFactorRedirect?: boolean;
  /** Turning two-step on. */
  totpURI?: string;
  backupCodes?: string[];
}

export async function authCall(path: string, body: object = {}): Promise<{ data?: Answer; error?: string }> {
  const res = await fetch(`/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { error: "Couldn't reach the server. Check your connection." };
  const data = (await res.json().catch(() => null)) as (Answer & { code?: string }) | null;
  if (res.ok) return { data: data ?? {} };
  if (res.status === 429) return { error: "Too many tries. Wait a minute." };
  return { error: MESSAGES[data?.code ?? ""] ?? "That didn't work. Try again." };
}
