/** Who may sign in and what each request may do; every private route is guarded. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { accountsConfigured, canSendMail, decide, googleConfigured, isValidName, emailList, joinAs, onList, refusedChange, safeNext, type SignedIn } from "../lib/server/access.ts";

const person = (over: Partial<SignedIn> = {}): SignedIn => ({ id: "1", email: "a@x.com", name: "A", role: "member", disabled: false, ...over });

test("sign-in is on only with every setting", () => {
  const all = { DATABASE_URL: "d", BETTER_AUTH_SECRET: "s", BETTER_AUTH_URL: "http://x" };
  assert.equal(accountsConfigured(all), true);
  assert.equal(accountsConfigured({ ...all, BETTER_AUTH_URL: " " }), false);
});

test("Google and email are optional; development needs no mail service", () => {
  assert.equal(googleConfigured({ GOOGLE_CLIENT_ID: "i" }), false);
  assert.equal(canSendMail({}, true), true);
  assert.equal(canSendMail({}, false), false);
  assert.equal(canSendMail({ RESEND_API_KEY: "k", EMAIL_FROM: "a@x.com" }, false), true);
  assert.equal(isValidName("  "), false);
  assert.equal(isValidName("a".repeat(101)), false);
});

test("who may join: named admins, invited, then listed addresses or domains", () => {
  const allowed = emailList("Bo@y.com, @x.com");
  assert.deepEqual(allowed, ["bo@y.com", "@x.com"]);
  assert.equal(onList("A@X.com", allowed), true);
  assert.equal(onList("a@evilx.com", allowed), false);
  assert.equal(joinAs("boss@x.com", ["boss@x.com"], [], null), "admin");
  assert.equal(joinAs("z@x.com", ["@x.com"], [], null), null, "a domain makes nobody an admin");
  assert.equal(joinAs("new@z.com", [], allowed, "admin"), "admin");
  assert.equal(joinAs("a@x.com", [], allowed, null), "member");
  assert.equal(joinAs("a@z.com", [], allowed, null), null);
});

test("requests with sign-in", () => {
  const site = { accounts: true, dev: false };
  assert.equal(decide(site, null), 401);
  assert.equal(decide(site, person()), 200);
  assert.equal(decide(site, person({ disabled: true })), 403);
  assert.equal(decide(site, person(), { admin: true }), 403);
  assert.equal(decide(site, person({ role: "admin" }), { admin: true }), 200);
});

test("requests without sign-in: as before in dev, costly tools off when deployed", () => {
  assert.equal(decide({ accounts: false, dev: true }, null, { costly: true }), 200);
  assert.equal(decide({ accounts: false, dev: false }, null, { costly: true }), 503);
  assert.equal(decide({ accounts: false, dev: false }, null), 200);
  assert.equal(decide({ accounts: false, dev: true }, null, { admin: true }), 503);
});

test("after sign-in only paths on this site; an admin can't lock themselves out", () => {
  assert.equal(safeNext("/editor/new"), "/editor/new");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "", null]) assert.equal(safeNext(bad), "/projects");
  assert.ok(refusedChange("1", "1", { disabled: true }));
  assert.ok(refusedChange("1", "1", { role: "member" }));
  assert.ok(refusedChange("1", "1", { resetTwoStep: true }));
  assert.equal(refusedChange("1", "2", { disabled: true }), null);
});

/** Readable by anyone: sign-in itself, the health check, and what visitors and the POC site read. */
const PUBLIC: Record<string, string[]> = {
  "auth/[...all]": ["GET", "POST"],
  health: ["GET"],
  project: ["GET"],
  "projects/[id]": ["GET"],
  "plot-details": ["GET"],
};

const KEYED: Record<string, string> = {
  "client/projects/[id]/units": "await apiKeyFor(",
  "cron/cleanup": "hasCronSecret(",
};

test("every other API handler starts with the gate or checks its key", () => {
  const root = path.join(import.meta.dirname, "..", "app", "api");
  const routes = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("route.ts"));
  const open: string[] = [];
  for (const file of routes) {
    const name = path.dirname(file).split(path.sep).join("/");
    const source = readFileSync(path.join(root, file), "utf8");
    const found = [...source.matchAll(/^export (?:async function|function|const) (GET|POST|PUT|PATCH|DELETE)\b/gm)];
    found.forEach((m, i) => {
      const body = source.slice(m.index, found[i + 1]?.index);
      // Not signed in as a person: these check their own secret instead.
      const check = KEYED[name] ?? "await gate(";
      if (!PUBLIC[name]?.includes(m[1]) && !body.includes(check)) open.push(`${m[1]} /api/${name}`);
    });
  }
  assert.ok(routes.length > 15);
  assert.deepEqual(open, []);
});
