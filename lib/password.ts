/**
 * What a new password needs. The forms show these as a checklist and the server
 * refuses the same ones (lib/server/auth.ts). Passwords already set still work.
 */
import { MIN_PASSWORD } from "./server/access.ts";

export const PASSWORD_RULES: { label: string; isMet: (password: string) => boolean }[] = [
  { label: `At least ${MIN_PASSWORD} characters`, isMet: (p) => p.length >= MIN_PASSWORD },
  { label: "A lower-case letter", isMet: (p) => /\p{Ll}/u.test(p) },
  { label: "An upper-case letter", isMet: (p) => /\p{Lu}/u.test(p) },
  { label: "A number", isMet: (p) => /\p{N}/u.test(p) },
  { label: "A symbol, such as ! ? # or @", isMet: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
];

export const isStrongPassword = (password: string) => PASSWORD_RULES.every((rule) => rule.isMet(password));
