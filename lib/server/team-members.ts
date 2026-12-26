import "server-only";
import { emailList, joinAs } from "./access";
import { db } from "./db";
import type { MemberRole } from "./project-access";

/** Who a project is shared with. Callers check access first (team-projects findProject). */
export interface Member {
  /** Null while they have no account yet. */
  userId: string | null;
  email: string;
  name: string | null;
  role: MemberRole | "owner";
}

export async function members(projectId: string): Promise<Member[]> {
  const { rows } = await db()!.query<Member>(
    `SELECT u.id AS "userId", u.email, u.name, 'owner' AS role, 0 AS place FROM projects p JOIN "user" u ON u.id = p.owner_id WHERE p.id = $1
     UNION ALL SELECT u.id, u.email, u.name, m.role, 1 FROM project_members m JOIN "user" u ON u.id = m.user_id WHERE m.project_id = $1
     UNION ALL SELECT NULL, i.email, NULL, i.role, 2 FROM project_invites i WHERE i.project_id = $1
     ORDER BY place, email`,
    [projectId],
  );
  return rows.map(({ userId, email, name, role }) => ({ userId, email, name, role }));
}

/**
 * Shares with an address (again: changes their access). Someone without an
 * account can be added only if they are allowed one, or by an admin, who
 * thereby invites them to the site: an owner can't widen who may sign up.
 * "added" | "invited" (no account yet) | "owner" | "unknown".
 */
export async function addMember(projectId: string, email: string, role: MemberRole, by: { id: string; role: "member" | "admin" }): Promise<"added" | "invited" | "owner" | "unknown"> {
  const pool = db()!;
  const found = await pool.query<{ id: string; owner: boolean }>(
    'SELECT u.id, u.id = p.owner_id AS owner FROM "user" u, projects p WHERE p.id = $1 AND lower(u.email) = lower($2)',
    [projectId, email],
  );
  const user = found.rows[0];
  if (user?.owner) return "owner";
  if (user) {
    await pool.query("INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT (project_id, user_id) DO UPDATE SET role = $3", [projectId, user.id, role]);
    return "added";
  }
  const invited = (await pool.query<{ role: "member" | "admin" }>("SELECT role FROM invites WHERE email = lower($1)", [email])).rows[0]?.role;
  if (!joinAs(email, emailList(process.env.ADMIN_EMAILS), emailList(process.env.ALLOWED_EMAILS), invited ?? null)) {
    if (by.role !== "admin") return "unknown";
    await pool.query("INSERT INTO invites (email, role, invited_by) VALUES (lower($1), 'member', $2) ON CONFLICT (email) DO NOTHING", [email, by.id]);
  }
  await pool.query("INSERT INTO project_invites (project_id, email, role) VALUES ($1, lower($2), $3) ON CONFLICT (project_id, email) DO UPDATE SET role = $3", [projectId, email, role]);
  return "invited";
}

export async function removeMember(projectId: string, email: string) {
  const pool = db()!;
  await pool.query('DELETE FROM project_members WHERE project_id = $1 AND user_id IN (SELECT id FROM "user" WHERE lower(email) = lower($2))', [projectId, email]);
  await pool.query("DELETE FROM project_invites WHERE project_id = $1 AND email = lower($2)", [projectId, email]);
}

/** Hands the project to a member who has an account; the old owner stays as an editor. */
export async function transfer(projectId: string, userId: string): Promise<boolean> {
  // One statement, so it can't half happen.
  const { rows } = await db()!.query(
    `WITH old AS (SELECT owner_id FROM projects WHERE id = $1),
          gone AS (DELETE FROM project_members WHERE project_id = $1 AND user_id = $2 RETURNING user_id),
          moved AS (UPDATE projects SET owner_id = gone.user_id FROM gone WHERE projects.id = $1 RETURNING projects.id)
     INSERT INTO project_members (project_id, user_id, role) SELECT $1, old.owner_id, 'editor' FROM old, moved RETURNING 1`,
    [projectId, userId],
  );
  return rows.length > 0;
}
