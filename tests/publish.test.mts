import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublishedFile, isPublishedId, isPublishKey, mapStrings, publishable, publishedName, publishId } from "../lib/publish-id.ts";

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
