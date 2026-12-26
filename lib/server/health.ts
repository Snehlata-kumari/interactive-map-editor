/**
 * Whether the backend's parts answer (GET /api/health). Pure: the checks are
 * passed in. Statuses only: the answer is public, so no addresses or errors.
 */
export type Status = "ok" | "unset" | "unreachable";

/** Resolves when the part answers; null when it isn't set up. */
export type Check = (() => Promise<unknown>) | null;

export interface Health {
  ok: boolean;
  database: Status;
  storage: Status;
  /** Migrations not yet applied; null if the database can't say. */
  pendingMigrations: number | null;
}

async function status(check: Check): Promise<Status> {
  if (!check) return "unset";
  return check().then(
    () => "ok" as const,
    () => "unreachable" as const,
  );
}

export async function health(checks: { database: Check; storage: Check; pending: () => Promise<number> }): Promise<Health> {
  const [database, storage] = await Promise.all([status(checks.database), status(checks.storage)]);
  const pendingMigrations = database === "ok" ? await checks.pending().catch(() => null) : null;
  return { ok: database === "ok" && storage === "ok" && pendingMigrations === 0, database, storage, pendingMigrations };
}
