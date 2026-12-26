/**
 * The one look of the app's emails: a heading, what it is, one button, and what
 * to do if it wasn't asked for. Returns HTML and the same words as plain text.
 * Email programs ignore style sheets, so every style is written on the element.
 */
export interface EmailContent {
  heading: string;
  intro: string;
  button: { label: string; url: string };
  /** Under the button: how long the link works, what to do if it's unexpected. */
  note: string;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function renderEmail({ heading, intro, button, note }: EmailContent): { html: string; text: string } {
  const url = escape(button.url);
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:${FONT};color:#1d1d1f;">
  <div style="display:none;max-height:0;overflow:hidden;">${escape(intro)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e3e3e6;border-radius:12px;">
        <tr><td style="padding:24px 32px 0;font-size:13px;font-weight:600;color:#6e6e73;">Map Editor</td></tr>
        <tr><td style="padding:12px 32px 0;font-size:22px;font-weight:600;line-height:1.3;">${escape(heading)}</td></tr>
        <tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.6;">${escape(intro)}</td></tr>
        <tr><td style="padding:24px 32px;">
          <a href="${url}" style="display:inline-block;background:#0a74cc;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:8px;">${escape(button.label)}</a>
        </td></tr>
        <tr><td style="padding:0 32px;font-size:13px;line-height:1.6;color:#6e6e73;">${escape(note)}</td></tr>
        <tr><td style="padding:16px 32px 24px;font-size:12px;line-height:1.6;color:#6e6e73;word-break:break-all;">
          If the button doesn't work, open this address:<br><a href="${url}" style="color:#0a74cc;">${url}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = `${heading}\n\n${intro}\n\n${button.label}:\n${button.url}\n\n${note}`;
  return { html, text };
}
