import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublishedFile, isPublishedId, isPublishKey, mapStrings, publishable, publishedName, publishId, isPreviewId, isSlug, newPreviewId, slugFrom } from "../lib/publish-id.ts";

test("a page's id comes from its key, and doesn't give the key away", async () => {
  const key = "3f0c1c52-7d7f-4a53-9a51-0a4c8a4f7b11";
  const id = await publishId(key);
  assert.ok(isPublishKey(key) && isPublishedId(id));
  assert.equal(await publishId(key), id);
  assert.notEqual(await publishId(key.replace("3", "4")), id);
  assert.ok(!isPublishKey("x") && !isPublishKey(undefined) && !isPublishedId("live-../../x") && !isPublishedId("coral-bay"));
});

test("file names stay inside the project's folder and keep an extension", () => {
  assert.equal(publishedName("local:1a2b3c4d-photo.jpg", "image/jpeg"), "1a2b3c4d-photo.jpg");
  assert.equal(publishedName("local:1a2b3c4d-logo", "image/svg+xml"), "1a2b3c4d-logo.svg");
  assert.equal(publishedName("local:1a2b3c4d-a..b.png", "image/png"), "1a2b3c4d-a.b.png");
  for (const n of ["1a2b3c4d-photo.jpg", publishedName("local:1a2b3c4d-tour", "video/webm")]) assert.ok(isPublishedFile(n), n);
  for (const n of ["../x.png", "a/b.png", "a..b.png", "x", ""]) assert.ok(!isPublishedFile(n), n);
});

test("only media can be sent, and strings are replaced at any depth", () => {
  assert.ok(publishable("image/png") && publishable("video/mp4") && publishable("application/pdf"));
  assert.ok(!publishable("text/html") && !publishable("application/javascript") && !publishable(""));
  assert.deepEqual(mapStrings({ a: ["x", { b: "x", c: 1, d: null }] }, (s) => s + "!"), { a: ["x!", { b: "x!", c: 1, d: null }] });
});

test("a preview link's id is random and nothing else passes for one", () => {
  const id = newPreviewId();
  assert.ok(isPreviewId(id) && id !== newPreviewId());
  for (const n of ["pre-", "pre-123", `${id}0`, id.replace("pre-", "live-"), "marina"]) assert.ok(!isPreviewId(n), n);
});

test("an address is made from the title, and can't pass for another kind of id", () => {
  assert.equal(slugFrom("Saffron Dunes · Phase 2"), "saffron-dunes-phase-2");
  assert.equal(slugFrom("Résidences Éléa"), "residences-elea");
  for (const title of ["", "مشروع", "current", "Live 5", "Pre-launch"]) assert.equal(slugFrom(title), "project", title);
  assert.ok(isSlug(slugFrom("a".repeat(200))) && isSlug("marina-2"));
  for (const n of ["Marina", "a--b", "-a", "a-", "a/b", "..", "live-x", "pre-x", "current", "a".repeat(81)]) assert.ok(!isSlug(n), n);
});
