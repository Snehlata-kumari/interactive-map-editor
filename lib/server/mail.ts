import "server-only";
import { after } from "next/server";
import { mailConfigured } from "./access";

/**
 * Account emails, sent through Resend's web API (RESEND_API_KEY, EMAIL_FROM).
 * Without it, development prints the message in the terminal; a deployed site
 * sends nothing and never writes a sign-in link to its log.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendMail(mail: Mail): Promise<boolean> {
  if (!mailConfigured(process.env)) {
    if (process.env.NODE_ENV !== "development") return false;
    console.info(`\n--- email to ${mail.to}: ${mail.subject} ---\n${mail.text}\n---\n`);
    return true;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, ...mail }),
    });
    if (!res.ok) console.error("email not sent: the mail service answered", res.status);
    return res.ok;
  } catch (e) {
    console.error("email not sent:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Send once the response has gone, so its timing says nothing about who has an account. */
export const sendLater = (mail: Mail) => after(() => sendMail(mail).then(() => undefined));
