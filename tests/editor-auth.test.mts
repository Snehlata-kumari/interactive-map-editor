import assert from "node:assert/strict";
import { test } from "node:test";
import { checkEditorAuth } from "../lib/editor-auth.ts";

const basic = (text: string) => `Basic ${Buffer.from(text).toString("base64")}`;

test("a deployed site without a password stays closed; dev stays open", async () => {
  assert.equal(await checkEditorAuth(null, undefined, false), "unset");
  assert.equal(await checkEditorAuth(basic("a:b"), "", false), "unset");
  assert.equal(await checkEditorAuth(null, undefined, true), "ok");
});

test("only the right password gets in, under any user name", async () => {
  assert.equal(await checkEditorAuth(basic("anyone:pa:ss wörd"), "pa:ss wörd", false), "ok");
  for (const header of [null, "Bearer x", "Basic !!!", basic("anyone:wrong"), basic("pa:ss wörd")])
    assert.equal(await checkEditorAuth(header, "pa:ss wörd", false), "denied", String(header));
  assert.equal(await checkEditorAuth(null, "x", true), "denied");
});
