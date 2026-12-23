import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptedMime, fileIssue } from "../lib/draft.ts";
import { sniffMime } from "../lib/file-inspect.ts";

const slot = (mime: string[], maxBytes?: number) => ({ level: "unit", id: "x", label: "X", spec: "", mime, maxBytes });
const HUGE = 5 * 2 ** 30;

test("images and videos of any size and common format are taken", () => {
  for (const mime of ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]) assert.equal(fileIssue(slot(["image/webp"], 1), { mime, bytes: HUGE }), undefined);
  for (const mime of ["video/mp4", "video/webm"]) assert.equal(fileIssue(slot(["video/mp4"], 1), { mime, bytes: HUGE }), undefined);
});

test("the wrong kind of file is still refused, and documents keep their limit", () => {
  assert.match(fileIssue(slot(["image/webp"]), { mime: "application/pdf", bytes: 1 })!, /accepted format/);
  assert.match(fileIssue(slot(["image/webp"]), { mime: "image/heic", bytes: 1 })!, /accepted format/);
  assert.match(fileIssue(slot(["application/pdf"], 1048576), { mime: "application/pdf", bytes: HUGE })!, /Larger than 1 MB/);
  assert.deepEqual(acceptedMime({ mime: ["application/pdf"] }), ["application/pdf"]);
});

test("an iPhone HEIC photo isn't taken for AVIF", () => {
  const head = (brand: string) => new TextEncoder().encode(`\0\0\0\x18ftyp${brand}`);
  assert.equal(sniffMime(head("heic")), "image/heic");
  assert.equal(sniffMime(head("avif")), "image/avif");
});
