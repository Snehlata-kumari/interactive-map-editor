import * as yup from "yup";
import { UnitsSource } from "@/contract/schema.ts";

/**
 * What the route handlers accept (checked strictly: nothing is converted).
 * Objects keep unknown keys: these check what the server relies on and leave
 * the rest of a project or draft alone.
 */
const text = yup.string().max(300);
const id = yup.string().required().max(300);
/** May be empty, unlike `id`. */
const string = yup.string().defined();
const title = yup.string().max(200);
const list = <T extends yup.Schema>(of: T) => yup.array(of).required();
/** An object whose every value passes (yup has no record type). */
const record = (check: (value: unknown) => boolean) =>
  yup.object().default(undefined).test("record", "Bad value", (o) => o === undefined || Object.values(o).every(check));
const email = yup.string().required().email().max(200);

const shape = yup.object({ id: string, kind: string, points: yup.array().required() });

/** A project in the editor's format. */
export const PROJECT = yup
  .object({
    title: yup.string().required().matches(/\S/),
    startScene: string,
    categories: list(yup.object({ id: string })),
    scenes: list(yup.object({ id: string, image: string, shapes: list(shape) })),
  })
  .required();

/** Projects (top bar): new, open, delete. */
export type ProjectAction = { action: "new"; title?: string } | { action: "open"; name: string } | { action: "delete"; name: string };
export const PROJECT_ACTION = yup
  .object({
    action: yup.string().required().oneOf(["new", "open", "delete"]),
    title,
    name: text.when("action", { is: "new", otherwise: (s) => s.required() }),
  })
  .required();

export type NewDraft = { template: string; name?: string };
export const NEW_DRAFT = yup.object({ template: id, name: title }).required();

// Drafts. yup's object() lets arrays through, and has no record type.
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const records = (check: (value: unknown) => boolean) =>
  yup.mixed().test("record", "Bad value", (o) => o === undefined || (isRecord(o) && Object.values(o).every(check)));
const isText = (v: unknown) => typeof v === "string";
const isFieldInput = (v: unknown) =>
  v === null || ["string", "number", "boolean"].includes(typeof v) || (Array.isArray(v) && v.every((x) => isText(x) || (isRecord(x) && isText(x.label) && isText(x.value))));
/** `use`: a slot → one shared media id, or rules that each name one. */
const assignments = records((v) => isText(v) || (Array.isArray(v) && v.every((r) => isRecord(r) && isText(r.resource))));

/** A draft of a new project (lib/draft.ts), as the form saves it. */
export const DRAFT = yup
  .object({
    id,
    template: yup.object({ id, version: string }).required(),
    created: string,
    updated: string,
    values: records(isFieldInput).required(),
    entities: list(
      yup.object({ id, type: id, label: string, ref: text, parent: text, categories: records(isText), values: records((v) => v === null || typeof v === "number"), use: assignments }),
    ),
    files: list(yup.object({ id, asset: id, entity: text, resource: text, src: string, name: string, mime: string, bytes: yup.number().required() })),
    resources: yup.array(yup.object({ id, kind: id, label: string, scope: text })),
    use: assignments,
    start: text,
    labels: records(isText),
  })
  .required();

const fileRef = yup.object({ file: string }).default(undefined);
const unit = yup.object({
  // "__proto__" would land on the stored object's prototype, not in it.
  hotspotId: id.notOneOf(["__proto__"]),
  zone: text,
  plotLabel: text,
  mdTypology: text,
  facadeOption: text,
  status: text,
  mdPlotArea: yup.number(),
  gfa: yup.number(),
  parking: yup.number(),
  confirmed: yup.boolean(),
  plotSheet: fileRef,
  facadeImage: fileRef,
  extra: record((v) => typeof v === "string"),
});
export const PLOT_DETAILS = yup.object({ units: list(unit.required()).max(20000), publish: yup.boolean() }).required();

export const GENERATE_MODE = yup.string().required().oneOf(["areas", "plots", "lines", "amenities"] as const);
/** The scene a generator runs on: it needs a picture and a reference. */
export const GENERATE_SCENE = yup
  .object({
    id,
    image: string,
    width: yup.number().required().positive(),
    height: yup.number().required().positive(),
    shapes: list(shape),
    trace: yup.object({ image: string }).required(),
  })
  .required();
export const GENERATE = yup.object({ mode: GENERATE_MODE, scene: GENERATE_SCENE, prefix: text }).required();

/** "Connect API": the contract's own rules for how to read it. The editor
 *  always sends a header name, so it only has to be a real one when it is used. */
const contractRule = (part: "auth" | "header" | "list" | "paging") =>
  yup.mixed().test(part, "Bad value", (v) => v === undefined || v === "" || UnitsSource.shape[part].safeParse(v).success);
export const UNITS_PREVIEW = yup
  .object({
    url: yup.string().required().max(2000),
    auth: contractRule("auth"),
    header: yup.string().max(100).when("auth", { is: "api-key", then: (s) => s.matches(/^[A-Za-z0-9-]+$/) }),
    list: contractRule("list"),
    paging: contractRule("paging"),
    all: yup.boolean(),
  })
  .required();

/* ---- Shared projects and people -------------------------------------- */
export const NEW_TEAM_PROJECT = yup.object({ title: yup.string().required().matches(/\S/).max(200) }).required();
export const MEMBER = yup.object({ email, role: yup.string().required().oneOf(["editor", "viewer"] as const) }).required();
export const NEW_OWNER = yup.object({ owner: id }).required();
export const MEMBER_EMAIL = yup.object({ email }).required();
export const RESTORE = yup.object({ restore: yup.boolean().required().oneOf([true]) }).required();
export const PERSON_CHANGE = yup
  .object({ role: yup.string().oneOf(["member", "admin"] as const), disabled: yup.boolean(), resetTwoStep: yup.boolean().oneOf([true]) })
  .required();
export const SITE_INVITE = yup.object({ email, role: yup.string().oneOf(["member", "admin"] as const) }).required();
export const UPLOADED_ASSET = yup.object({ path: yup.string().required().max(300) }).required();

export const NEW_API_KEY = yup.object({ name: yup.string().required().matches(/\S/).max(80) }).required();

/** Publishing a server project: an optional note, and the address the first time. */
export const PUBLISH_PROJECT = yup.object({ note: yup.string().max(500), slug: yup.string().max(80) }).required();

/** Unit data set by hand or by a client's system; null puts a field back to "as published". */
const amount = yup.number().nullable().min(0).max(1e12);
const unitValues = {
  status: yup.string().nullable().max(100),
  price: amount,
  area: amount,
  extra: yup.object().nullable().default(undefined).test("text", "Card lines are text", (o) => o == null || (Object.keys(o).length <= 30 && Object.entries(o).every(([k, v]) => k.length <= 100 && typeof v === "string" && v.length <= 500))),
};
export const UNIT_VALUES = yup.object(unitValues).required();
export const UNIT_LIST = yup.object({ units: yup.array(yup.object({ id, ...unitValues }).required()).required().max(5000) }).required();
