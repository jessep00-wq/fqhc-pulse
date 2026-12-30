// Client-safe rules for founder-approved outreach email.
export const OUTREACH_FROM = "jessica@measurewise.org";
export const OUTREACH_FROM_NAME = "Jessica Smith";
export const OUTREACH_DAILY_LIMIT = 20;
/** Stored on an approved draft before the send starts, so a lost response can never cause a resend. */
export const DELIVERY_UNCONFIRMED =
  "Delivery not confirmed. Check your Sent folder before doing anything else.";

export function outreachBody(body: string, address: string) {
  return `${body.trim()}\n\n--\nIf you would rather not hear from me, reply "no thanks" and I will not email you again.\nMeasureWise, ${address.trim().replace(/\s*[\r\n]+\s*/g, ", ")}`;
}

/** CAN-SPAM needs a street address or PO box, not only a city. */
export function isMailingAddress(v: string) {
  return v.trim().length >= 12 && /\d/.test(v) && /[a-z]/i.test(v);
}

export interface SentLike {
  status: string;
  channel: string;
  sent_at: string | null;
  updated_at: string;
  rejected_reason: string | null;
}
/** Emails sent, or possibly sent, in the last 24 hours. */
export function sentInLastDay(rows: SentLike[], now: Date) {
  const since = now.getTime() - 86400000;
  return rows.filter((r) => {
    if (r.channel !== "email") return false;
    if (r.status === "sent")
      return !!r.sent_at && new Date(r.sent_at).getTime() > since;
    return (
      r.rejected_reason === DELIVERY_UNCONFIRMED &&
      new Date(r.updated_at).getTime() > since
    );
  }).length;
}

const b64 = (s: string) =>
  btoa(
    Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(
      "",
    ),
  );
const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const wrap = (s: string) => s.replace(/(.{76})/g, "$1\r\n");

export function rawOutreachEmail(m: {
  to: string;
  subject: string;
  text: string;
}) {
  if (/[\r\n]/.test(m.subject) || !/^[^\s@<>,;"]+@[^\s@<>,;"]+$/.test(m.to))
    throw new Error("The recipient or subject is not valid");
  // RFC 2047 limits each encoded word to 75 characters.
  const words: string[] = [];
  let chunk = "";
  for (const ch of m.subject) {
    if (new TextEncoder().encode(chunk + ch).length > 45) {
      words.push(chunk);
      chunk = "";
    }
    chunk += ch;
  }
  words.push(chunk);
  const subject = /^[\x20-\x7e]*$/.test(m.subject)
    ? m.subject
    : words.map((w) => `=?UTF-8?B?${b64(w)}?=`).join("\r\n ");
  const boundary = crypto.randomUUID();
  const part = (type: string, content: string) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset="UTF-8"`,
    "Content-Transfer-Encoding: base64",
    "",
    wrap(b64(content)),
  ];
  return b64(
    [
      `From: ${OUTREACH_FROM_NAME} <${OUTREACH_FROM}>`,
      `To: ${m.to}`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      ...part("text/plain", m.text),
      ...part("text/html", escapeHtml(m.text).replace(/\r?\n/g, "<br>")),
      `--${boundary}--`,
    ].join("\r\n"),
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
