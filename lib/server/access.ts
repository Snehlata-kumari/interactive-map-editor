/**
 * Who may sign in and what a request may do. Pure (tests/sign-in.test.mts);
 * lib/server/gate.ts applies it to requests.
 */
export type Role = "member" | "admin";

export interface SignedIn {
  id: string;
  email: string;
  name: string;
  role: Role;
  disabled: boolean;
}

type Env = Record<string, string | undefined>;

const has = (env: Env, ...keys: string[]) => keys.every((k) => !!env[k]?.trim());

/**
 * Sign-in works only with all of these; without them the app runs as before it.
 * The site's address is required so emailed links never come from the request's Host.
 */
export const SIGN_IN_SETTINGS = ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL"] as const;
export const accountsConfigured = (env: Env) => has(env, ...SIGN_IN_SETTINGS);

export const googleConfigured = (env: Env) => has(env, "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET");
export const mailConfigured = (env: Env) => has(env, "RESEND_API_KEY", "EMAIL_FROM");
/** Creating an account and resetting a password need email; in development the link is printed instead. */
export const canSendMail = (env: Env, dev: boolean) => dev || mailConfigured(env);

export const MIN_PASSWORD = 10;
export const MAX_NAME = 100;
export const isValidName = (name: string) => !!name.trim() && name.trim().length <= MAX_NAME;

/** "a@x.com, @y.com" → lower-case entries. */
export const emailList = (value: string | undefined) =>
  (value ?? "")
    .split(/[,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** An address, or anyone at a domain written "@company.com". */
export function onList(email: string, list: string[]): boolean {
  const e = email.trim().toLowerCase();
  const domain = e.slice(e.lastIndexOf("@"));
  return list.some((entry) => entry === e || entry === domain);
}

/** May this address make an account, and as what? Null: no. */
export function joinAs(email: string, admins: string[], allowed: string[], invited: Role | null): Role | null {
  // An admin is named one by one, never by domain.
  if (admins.includes(email.trim().toLowerCase())) return "admin";
  if (invited) return invited;
  return onList(email, allowed) ? "member" : null;
}

export interface Need {
  admin?: boolean;
  /** Only a signed-in person will do: there is nothing to show where there is no sign-in. */
  account?: boolean;
  /** Spends money or writes storage: off on a deployed site that has no sign-in. */
  costly?: boolean;
}

/** 200, or the status that refuses the request. */
export function decide(site: { accounts: boolean; dev: boolean }, user: SignedIn | null, need: Need = {}): 200 | 401 | 403 | 503 {
  if (!site.accounts) {
    if (need.admin || need.account) return 503; // there are no people
    return need.costly && !site.dev ? 503 : 200;
  }
  if (!user) return 401;
  if (user.disabled) return 403;
  return need.admin && user.role !== "admin" ? 403 : 200;
}

/** Where to go after signing in: a path on this site only. */
export const safeNext = (next: string | null | undefined, fallback = "/projects") => (next && /^\/(?![/\\])/.test(next) ? next : fallback);

/** Why an admin's change is refused, or null. Stops an admin locking everyone out. */
export function refusedChange(actor: string, target: string, change: { role?: Role; disabled?: boolean; resetTwoStep?: boolean }): string | null {
  if (actor !== target) return null;
  if (change.disabled) return "You can't disable your own account";
  if (change.role === "member") return "You can't remove your own admin role";
  if (change.resetTwoStep) return "Turn two-step off on your Profile page instead";
  return null;
}
