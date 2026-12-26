import assert from "node:assert/strict";
import { test } from "node:test";
import type { Schema } from "yup";
import { emptyDraft } from "../lib/draft.ts";
import { readForm, readJson } from "../lib/request-input.ts";
import { DRAFT, GENERATE_MODE, PLOT_DETAILS, PROJECT, PROJECT_ACTION, MEMBER, RESTORE, UNITS_PREVIEW } from "../lib/request-schemas.ts";
import { loadTemplate } from "../lib/templates/registry.ts";

const post = (body: BodyInit, headers: Record<string, string> = { "content-type": "application/json" }) => new Request("http://localhost/api/x", { method: "POST", body, headers });
const fits = (schema: Schema, value: unknown) => schema.isValidSync(value, { strict: true });
const status = (value: unknown) => (value instanceof Response ? value.status : 200);

test("a JSON body is refused unless it says it is JSON, parses and fits", async () => {
  const open = JSON.stringify({ action: "open", name: "uae" });
  assert.deepEqual(await readJson(post(open), PROJECT_ACTION), { action: "open", name: "uae" });
  assert.equal(status(await readJson(post(open, { "content-type": "text/plain" }), PROJECT_ACTION)), 415);
  assert.equal(status(await readJson(post("{"), PROJECT_ACTION)), 400);
  assert.equal(status(await readJson(post(JSON.stringify({ action: "delete" })), PROJECT_ACTION)), 400);
  assert.equal(status(await readJson(post(JSON.stringify({ action: "new", title: 5 })), PROJECT_ACTION)), 400);
});

test("the body is handed on as sent: same keys, same order", async () => {
  const sent = { extra: 1, scenes: [], categories: [], startScene: "", title: " Map " };
  assert.equal(JSON.stringify(await readJson(post(JSON.stringify(sent)), PROJECT)), JSON.stringify(sent));
});

test("a form from another site or a broken one is refused", async () => {
  const data = new FormData();
  data.set("a", "1");
  const from = (origin: string) => new Request("http://localhost/api/x", { method: "POST", body: data, headers: { origin, host: "localhost" } });
  assert.equal(status(await readForm(from("http://localhost"))), 200);
  assert.equal(status(await readForm(from("https://evil.example"))), 403);
  assert.equal(status(await readForm(from("null"))), 403);
  assert.equal(status(await readForm(post("nonsense", { "content-type": "text/plain" }))), 400);
});

test("a new draft, as the form saves it, is accepted", async () => {
  const [name] = (await import("node:fs")).readdirSync("templates", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const template = await loadTemplate(name);
  assert.ok(template);
  const draft = { ...emptyDraft(template, "draft-0000000000"), updated: new Date().toISOString() };
  assert.ok(fits(DRAFT, JSON.parse(JSON.stringify(draft))));
  assert.ok(!fits(DRAFT, { ...draft, files: "none" }));
});

test("odd values that used to get through", () => {
  assert.ok(!fits(GENERATE_MODE, "toString"));
  assert.ok(!fits(PLOT_DETAILS, { units: [{ hotspotId: "__proto__" }] }));
  assert.ok(!fits(PLOT_DETAILS, { units: [null] }));
  assert.ok(!fits(PLOT_DETAILS, { units: [{ hotspotId: "a", extra: { x: 1 } }] }));
  assert.ok(fits(PLOT_DETAILS, { units: [{ hotspotId: "a" }] }));
  assert.ok(!fits(UNITS_PREVIEW, { url: "https://a.example", auth: "api-key", header: "bad header" }));
  // The editor sends its header box whatever the sign-in.
  assert.ok(fits(UNITS_PREVIEW, { url: "https://a.example", auth: "none", header: "" }));
  // Nothing is converted on the way in.
  assert.ok(!fits(RESTORE, { restore: "true" }));
  assert.ok(!fits(MEMBER, { email: "a@b.co", role: "owner" }));
});
