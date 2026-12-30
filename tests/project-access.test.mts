/** Who may open, change and share a server project, and what may be uploaded to it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { assetType, extensionFor } from "../lib/asset-types.ts";
import { decide } from "../lib/server/access.ts";
import { accessTo, can } from "../lib/server/project-access.ts";

const member = { id: "u", role: "member" as const };

test("owner, admin, member and stranger", () => {
  assert.equal(accessTo(member, { ownerId: "u", memberRole: null }), "owner");
  assert.equal(accessTo(member, { ownerId: "x", memberRole: "viewer" }), "viewer");
  assert.equal(accessTo(member, { ownerId: "x", memberRole: null }), null);
  assert.equal(accessTo({ id: "a", role: "admin" }, { ownerId: "x", memberRole: null }), "admin");
});

test("viewers only view, editors also save, only owner and admin share or delete", () => {
  assert.deepEqual([can("viewer", "view"), can("viewer", "edit"), can("viewer", "manage")], [true, false, false]);
  assert.deepEqual([can("editor", "edit"), can("editor", "manage")], [true, false]);
  assert.equal(can("owner", "manage"), true);
  assert.equal(can("admin", "manage"), true);
});

test("shared projects need sign-in, even in development", () => {
  assert.equal(decide({ accounts: false, dev: true }, null, { account: true }), 503);
  assert.equal(decide({ accounts: true, dev: false }, null, { account: true }), 401);
});

test("an image or PDF must be what it says; videos go by name; nothing else is kept", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
  const html = new TextEncoder().encode("<html><script>x</script>");
  assert.equal(assetType("a.png", png), "image/png");
  assert.equal(assetType("a.jpg", png), "image/png", "served as what it is");
  assert.equal(assetType("a.png", html), null);
  assert.equal(assetType("a.pdf", png), null);
  assert.equal(assetType("a.mp4", html), "video/mp4");
  assert.equal(assetType("a.html", html), null);
  assert.equal(extensionFor("image/jpeg"), "jpg");
});
