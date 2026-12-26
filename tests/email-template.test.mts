import assert from "node:assert/strict";
import { test } from "node:test";
import { renderEmail } from "../lib/email-template.ts";

const mail = renderEmail({
  heading: "You're invited",
  intro: `<img src=x onerror=alert(1)> invited you & others.`,
  button: { label: "Create your account", url: "https://maps.example.com/sign-up?a=1&b=2" },
  note: "Ignore this if unexpected.",
});

test("a name can't add markup to an email", () => {
  assert.ok(!mail.html.includes("<img"));
  assert.ok(mail.html.includes("&lt;img"));
});

test("the link is in the button and in the plain text", () => {
  assert.ok(mail.html.includes('href="https://maps.example.com/sign-up?a=1&amp;b=2"'));
  assert.ok(mail.text.includes("https://maps.example.com/sign-up?a=1&b=2"));
});
