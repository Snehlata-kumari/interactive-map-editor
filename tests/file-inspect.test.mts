import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffMime } from "../lib/file-inspect.ts";

// The hosted editor's upload check reads a file's type from its first bytes,
// like the server's sharp does: a wrong or empty browser guess mustn't matter.
const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

test("sniffMime: images, PDF and SVG by their first bytes", () => {
  assert.equal(sniffMime(bytes([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(sniffMime(bytes([0x89], "PNG\r\n")), "image/png");
  assert.equal(sniffMime(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 ")), "image/webp");
  assert.equal(sniffMime(bytes("GIF89a")), "image/gif");
  assert.equal(sniffMime(bytes([0, 0, 0, 0x1c], "ftypavif")), "image/avif");
  assert.equal(sniffMime(bytes("%PDF-1.7")), "application/pdf");
  assert.equal(sniffMime(bytes('<?xml version="1.0"?>\n<!-- icon -->\n<svg xmlns="http://www.w3.org/2000/svg"/>')), "image/svg+xml");
});

test("sniffMime: anything else is unknown (a renamed text file, a video)", () => {
  assert.equal(sniffMime(bytes("hello, this is not a picture")), undefined);
  assert.equal(sniffMime(bytes([0, 0, 0, 0x18], "ftypmp42")), undefined);
  assert.equal(sniffMime(new Uint8Array()), undefined);
});
