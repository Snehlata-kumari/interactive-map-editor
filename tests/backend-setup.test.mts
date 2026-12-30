/** Migration order and the health report. */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { health } from "../lib/server/health.ts";
import { type Connection, migrate, migrationFiles, migrationStatus, target } from "../lib/server/migrate.ts";

const folder = (files: Record<string, string>) => {
  const dir = mkdtempSync(path.join(tmpdir(), "migrations-"));
  for (const [name, sql] of Object.entries(files)) writeFileSync(path.join(dir, name), sql);
  return dir;
};

/** Remembers statements and what was recorded as applied. */
function fake(done: string[] = [], fails?: string) {
  const log: string[] = [];
  const names = [...done];
  const db: Connection = {
    async query(sql, params) {
      log.push(sql);
      if (sql === fails) throw new Error("bad SQL");
      if (sql.startsWith("SELECT to_regclass")) return { rows: [{ made: true }] };
      if (sql.startsWith("SELECT name")) return { rows: names.map((name) => ({ name })) };
      if (sql.startsWith("INSERT")) names.push(params![0] as string);
      return { rows: [] };
    },
  };
  return { db, log, names };
}

test("migrations run in name order, once", async () => {
  const dir = folder({ "0002_b.sql": "B", "0001_a.sql": "A", "README.md": "" });
  const { db, log } = fake(["0001_a.sql"]);
  assert.deepEqual(await migrate(db, dir), ["0002_b.sql"]);
  assert.equal(log.includes("A"), false);
  assert.deepEqual(await migrate(db, dir), []);
});

test("a failing migration is rolled back and stops the run", async () => {
  const dir = folder({ "0001_a.sql": "A", "0002_b.sql": "B" });
  const { db, log, names } = fake([], "A");
  await assert.rejects(migrate(db, dir), /bad SQL/);
  assert.equal(log.at(-1), "ROLLBACK");
  assert.equal(log.includes("B"), false);
  assert.deepEqual(names, []);
});

test("a badly named migration is refused", async () => {
  await assert.rejects(migrationFiles(folder({ "add-users.sql": "" })), /0001_projects/);
});

test("status says what is missing and what is newer, without writing", async () => {
  const dir = folder({ "0001_a.sql": "A", "0002_b.sql": "B" });
  const { db, log } = fake(["0001_a.sql", "0009_later.sql"]);
  assert.deepEqual(await migrationStatus(db, dir), { applied: ["0001_a.sql"], pending: ["0002_b.sql"], unknown: ["0009_later.sql"] });
  assert.ok(log.every((sql) => sql.startsWith("SELECT")));
});

test("a connection string is shown without its user or password", () => {
  assert.equal(target("postgres://admin:s3cret@db.example.com:5432/maps?sslmode=require"), "db.example.com:5432/maps");
  assert.equal(target("not an address"), "(unreadable address)");
});

test("health: ready only when both parts answer and nothing is pending", async () => {
  const up = async () => {};
  const down = async () => Promise.reject(new Error("secret address"));
  assert.deepEqual(await health({ database: up, storage: up, pending: async () => 0 }), { ok: true, database: "ok", storage: "ok", pendingMigrations: 0 });
  assert.equal((await health({ database: up, storage: up, pending: async () => 1 })).ok, false);
  const bad = await health({ database: down, storage: null, pending: async () => 0 });
  assert.deepEqual(bad, { ok: false, database: "unreachable", storage: "unset", pendingMigrations: null });
});
