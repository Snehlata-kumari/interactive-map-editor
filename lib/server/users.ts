import "server-only";
import type { Role } from "./access";
import { db } from "./db";

/** People and invitations (the People screen, admins only). */
export interface Person {
  id: string;
  email: string;
  name: string;
  role: Role;
  disabled: boolean;
  /** False until they open the link in their confirmation email. */
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}
export interface Invite {
  email: string;
  role: Role;
  createdAt: string;
}

export async function people(): Promise<{ users: Person[]; invites: Invite[] }> {
  const pool = db()!;
  const [users, invites] = await Promise.all([
    pool.query<Person>('SELECT id, email, name, role, disabled, "emailVerified", COALESCE("twoFactorEnabled", false) AS "twoFactorEnabled", "createdAt" FROM "user" ORDER BY lower(email)'),
    pool.query<Invite>('SELECT email, role, created_at AS "createdAt" FROM invites ORDER BY email'),
  ]);
  return { users: users.rows, invites: invites.rows };
}

/** False when that address already has an account. Inviting again changes the role. */
export async function invite(email: string, role: Role, by: string): Promise<boolean> {
  const pool = db()!;
  const has = await pool.query('SELECT 1 FROM "user" WHERE lower(email) = lower($1)', [email]);
  if (has.rowCount) return false;
  await pool.query("INSERT INTO invites (email, role, invited_by) VALUES (lower($1), $2, $3) ON CONFLICT (email) DO UPDATE SET role = $2, invited_by = $3", [email, role, by]);
  return true;
}

export async function removeInvite(email: string) {
  await db()!.query("DELETE FROM invites WHERE email = lower($1)", [email]);
}

/**
 * False when there is no such person. Disabling signs them out everywhere;
 * resetTwoStep is for someone who lost their phone and backup codes.
 */
export async function changePerson(id: string, change: { role?: Role; disabled?: boolean; resetTwoStep?: boolean }): Promise<boolean> {
  const pool = db()!;
  const done = await pool.query('UPDATE "user" SET role = COALESCE($2, role), disabled = COALESCE($3, disabled), "updatedAt" = now() WHERE id = $1', [id, change.role ?? null, change.disabled ?? null]);
  if (change.resetTwoStep) {
    await pool.query('DELETE FROM "twoFactor" WHERE "userId" = $1', [id]);
    await pool.query('UPDATE "user" SET "twoFactorEnabled" = false WHERE id = $1', [id]);
  }
  if (change.disabled || change.resetTwoStep) await pool.query('DELETE FROM session WHERE "userId" = $1', [id]);
  return !!done.rowCount;
}
