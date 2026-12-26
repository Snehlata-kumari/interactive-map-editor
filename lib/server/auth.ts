import "server-only";
import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { twoFactor } from "better-auth/plugins";
import { PostgresDialect } from "kysely";
import { canSendMail, emailList, googleConfigured, isValidName, joinAs, MIN_PASSWORD, type Role, type SignedIn } from "./access";
import { db } from "./db";
import { sendLater } from "./mail";
import { removeOwnDrafts } from "./team-drafts";
import { deleteOwnTrash, ownsProjects } from "./team-projects";

/**
 * Sign-in with email and password (plus an authenticator code when two-step is
 * on), or Google (Better Auth). Only addresses named in ADMIN_EMAILS /
 * ALLOWED_EMAILS, or invited on the People screen, get an account. A password is
 * only ever chosen from a link sent to the address. Its tables are
 * db/migrations: change the fields there too.
 */
function make() {
  const pool = db()!;
  const hasMail = canSendMail(process.env, process.env.NODE_ENV === "development");
  const roleFor = async (email: string) => {
    const { rows } = await pool.query<{ role: Role }>("SELECT role FROM invites WHERE email = lower($1)", [email]);
    return joinAs(email, emailList(process.env.ADMIN_EMAILS), emailList(process.env.ALLOWED_EMAILS), rows[0]?.role ?? null);
  };
  /** The editor must keep an admin who can sign in. */
  const keepAnAdmin = async (user: { id: string }) => {
    const { rows } = await pool.query<{ last: boolean }>(
      `SELECT role = 'admin' AND NOT EXISTS (SELECT 1 FROM "user" o WHERE o.id <> u.id AND o.role = 'admin' AND NOT o.disabled AND o."emailVerified") AS last FROM "user" u WHERE id = $1`,
      [user.id],
    );
    if (rows[0]?.last) throw new APIError("BAD_REQUEST", { code: "LAST_ADMIN" });
  };
  /** Before an account goes: the editor keeps an admin, and no project loses its owner. */
  const mayDelete = async (user: { id: string }) => {
    await keepAnAdmin(user);
    if (await ownsProjects(user.id)) throw new APIError("BAD_REQUEST", { code: "OWNS_PROJECTS" });
  };
  const send = (to: string, subject: string, text: string) => sendLater({ to, subject, text });
  return betterAuth({
    appName: "Map Editor",
    // No transaction: the hooks below query the pool while a user is being made, and
    // inside one, a few sign-ups at once would hold every connection and wait on each other.
    database: { dialect: new PostgresDialect({ pool }), type: "postgres", transaction: false },
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL!.trim(),
    socialProviders: googleConfigured(process.env)
      ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" as const } }
      : {},
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: MIN_PASSWORD,
      disableSignUp: !hasMail,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: hasMail
        ? async ({ user, url }) =>
            send(user.email, "Set your Map Editor password", `Open this link to choose your password. It works for one hour.\n\n${url}\n\nIf you didn't ask for this, ignore this email: nothing changes.`)
        : undefined,
      // The link came to their inbox, so the address is theirs.
      onPasswordReset: async ({ user }) => void (await pool.query('UPDATE "user" SET "emailVerified" = true WHERE id = $1', [user.id])),
    },
    // Used when someone changes their address: the new one has to be confirmed.
    emailVerification: {
      sendOnSignUp: false,
      sendVerificationEmail: async ({ user, url }) =>
        send(user.email, "Confirm your new Map Editor address", `Open this link to finish changing your address. It works for one hour.\n\n${url}\n\nIf you didn't ask for this, ignore this email.`),
    },
    plugins: [twoFactor({ issuer: "Map Editor" })],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Sign-up takes no password: whoever owns the inbox sets one from the emailed link.
        if (ctx.path === "/sign-up/email") return { context: { body: { ...ctx.body, password: randomUUID() + randomUUID() } } };
        if (ctx.path === "/change-email" && !(await roleFor(String(ctx.body?.newEmail ?? "")))) throw new APIError("BAD_REQUEST", { code: "EMAIL_NOT_ALLOWED" });
        if (ctx.path === "/delete-user") {
          const session = await signedIn(ctx.headers!);
          if (session) await mayDelete(session);
        }
      }),
    },
    // Counted in the database, so the limit holds across server instances.
    rateLimit: { storage: "database" },
    // list-sessions would hand every session's token to the page; the other has no use here.
    disabledPaths: ["/list-sessions", "/send-verification-email"],
    user: {
      // Approved from the old address, then confirmed from the new one.
      changeEmail: {
        enabled: hasMail,
        sendChangeEmailConfirmation: async ({ user, newEmail, url }) =>
          send(user.email, "Approve your new Map Editor address", `A change of your sign-in address to ${newEmail} was asked for. Open this link to approve it:\n\n${url}\n\nIf it wasn't you, don't open it, and change your password.`),
      },
      deleteUser: {
        enabled: hasMail,
        sendDeleteAccountVerification: async ({ user, url }) =>
          send(user.email, "Delete your Map Editor account", `Open this link, in the browser where you are signed in, to delete your account for good:\n\n${url}\n\nIf it wasn't you, don't open it, and change your password.`),
        beforeDelete: async (user) => {
          await mayDelete(user);
          await deleteOwnTrash(user.id);
          await removeOwnDrafts(user.id);
        },
      },
      additionalFields: {
        role: { type: "string", defaultValue: "member", input: false },
        disabled: { type: "boolean", defaultValue: false, input: false },
      },
    },
    onAPIError: { errorURL: "/sign-in" },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!isValidName(user.name)) return false;
            const role = await roleFor(user.email);
            return role ? { data: { ...user, role } } : false;
          },
          after: async (user) => void (await pool.query("DELETE FROM invites WHERE email = lower($1)", [user.email])),
        },
        update: {
          before: async (change) => {
            if (change.name !== undefined && !isValidName(change.name)) throw new APIError("BAD_REQUEST", { code: "INVALID_NAME" });
          },
          // A changed address uses up an invitation to it.
          after: async (user) => void (await pool.query("DELETE FROM invites WHERE email = lower($1)", [user.email])),
        },
      },
      session: {
        create: {
          before: async (session) => {
            const { rows } = await pool.query<{ disabled: boolean }>('SELECT disabled FROM "user" WHERE id = $1', [session.userId]);
            if (rows[0]?.disabled) return false;
          },
        },
      },
    },
  });
}

let instance: ReturnType<typeof make> | undefined;
/** Call only when accountsConfigured(). */
export const auth = () => (instance ??= make());

export async function signedIn(headers: Headers): Promise<SignedIn | null> {
  const session = await auth().api.getSession({ headers });
  if (!session) return null;
  const { id, email, name, role, disabled } = session.user;
  return { id, email, name, role: role === "admin" ? "admin" : "member", disabled: !!disabled };
}
