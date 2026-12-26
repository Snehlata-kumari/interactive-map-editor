import * as yup from "yup";
import { isSlug } from "./publish-id";
import { MAX_NAME } from "@/lib/server/access";
import { isStrongPassword } from "./password";

/** What each form on the screen accepts, with what to tell the person. The
 *  routes check again (lib/request-schemas.ts): this is for them, not for safety. */
const email = yup.string().trim().required("Enter your email address").email("Enter a full email address").max(200, "That address is too long");
const name = yup.string().trim().required("Enter your name").max(MAX_NAME, `Use up to ${MAX_NAME} characters`);
const password = (ask: string) => yup.string().required(ask);
const newPassword = yup
  .string()
  .required("Create a password")
  .max(128, "Use up to 128 characters")
  .test("strong", "This password doesn't meet the rules below yet", (p) => !p || isStrongPassword(p));
const again = yup.string().required("Repeat the password").oneOf([yup.ref("password")], "The two passwords don't match");
const projectName = yup.string().trim().required("Give the project a name first").max(200, "Use up to 200 characters");

export const SIGN_IN = yup.object({ email, password: password("Enter your password") });
export const SIGN_UP = yup.object({ name, email });
export const FORGOT = yup.object({ email });
export const NEW_PASSWORD = yup.object({ password: newPassword, again });
export const CHANGE_PASSWORD = yup.object({ current: password("Enter your current password"), password: newPassword.notOneOf([yup.ref("current")], "Choose a password different from the current one"), again });
export const PASSWORD_ONLY = yup.object({ password: password("Enter your password") });
export const CODE = yup.object({ code: yup.string().trim().required("Enter the code").matches(/^\d{6}$/, "The code has 6 digits") });
export const BACKUP_CODE = yup.object({ code: yup.string().trim().required("Enter a backup code"), trust: yup.boolean().default(false) });
export const SIGN_IN_CODE = CODE.shape({ trust: yup.boolean().default(false) });
export const NAME = yup.object({ name });
/** Buttons with nothing to fill in. */
export const NOTHING = yup.object({});

export const INVITE = yup.object({ email, role: yup.string().oneOf(["member", "admin"] as const).required() });
export const SHARE = yup.object({ email, role: yup.string().oneOf(["editor", "viewer"] as const).required() });
export const NEW_PROJECT = yup.object({ title: projectName, template: yup.string().default("") });
export const API_KEY = yup.object({ name: yup.string().trim().required("Give the key a name").max(80) });
export const PUBLISH = yup.object({
  slug: yup.string().default("").test("slug", "Use small letters, numbers and hyphens", (s) => !s || isSlug(s)),
  note: yup.string().default("").max(500, "Use up to 500 characters"),
});
/** One unit on the Units screen; empty = as published. */
const amountText = yup.string().default("").test("amount", "Use a number, such as 2450000", (s) => !s || /^\d[\d,]*(\.\d+)?$/.test(s.trim()));
export const UNIT_EDIT = yup.object({ status: yup.string().default(""), price: amountText, area: amountText });
export const NEW_GROUP = yup.object({ name: yup.string().trim().required("Name the group").max(100, "Use up to 100 characters") });
