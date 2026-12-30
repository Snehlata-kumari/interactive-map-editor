import assert from "node:assert/strict";
import { test } from "node:test";
import { isStrongPassword } from "../lib/password.ts";

test("a password needs length, both cases, a number and a symbol", () => {
  assert.equal(isStrongPassword("Riverside-42"), true);
  for (const weak of ["Ab1!xyz", "riverside-42", "RIVERSIDE-42", "Riverside-ab", "Riverside4242", "Riverside 4242"]) assert.equal(isStrongPassword(weak), false, weak);
});
