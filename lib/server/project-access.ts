/** Who may do what with a server project. Pure, so it is tested directly. */
export type MemberRole = "editor" | "viewer";
export type Access = "owner" | "admin" | "editor" | "viewer";
/** view: open and export · edit: save and upload · manage: share, hand over, delete. */
export type Action = "view" | "edit" | "manage";

const MAY: Record<Access, Action[]> = {
  owner: ["view", "edit", "manage"],
  admin: ["view", "edit", "manage"],
  editor: ["view", "edit"],
  viewer: ["view"],
};

/** Null: this person must not learn the project exists. */
export function accessTo(user: { id: string; role: "member" | "admin" }, project: { ownerId: string; memberRole: MemberRole | null }): Access | null {
  if (project.ownerId === user.id) return "owner";
  if (user.role === "admin") return "admin";
  return project.memberRole;
}

export const can = (access: Access, action: Action) => MAY[access].includes(action);

/** Days a deleted project can still be restored. */
export const TRASH_DAYS = 30;
