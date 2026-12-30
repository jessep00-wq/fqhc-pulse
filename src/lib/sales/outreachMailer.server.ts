import { OUTREACH_FROM } from "./outreachEmail";

const GATEWAY = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";
export type SendResult = "sent" | "refused" | "unknown";
export interface OutreachMailer {
  ready: () => Promise<boolean>;
  send: (raw: string) => Promise<SendResult>;
}

/** Sends only through the founder's own mailbox. Resend forbids cold outreach. */
export function gmailMailer(): OutreachMailer {
  const lovable = process.env["LOVABLE_API_KEY"];
  const connection = process.env["GOOGLE_MAIL_API_KEY"];
  const headers = {
    Authorization: `Bearer ${lovable}`,
    "X-Connection-Api-Key": connection ?? "",
    "Content-Type": "application/json",
  };
  return {
    async ready() {
      if (!lovable || !connection) return false;
      try {
        const res = await fetch(`${GATEWAY}/users/me/settings/sendAs`, {
          headers,
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
          console.error("Outreach mailbox check failed", res.status, await res.text());
          return false;
        }
        const { sendAs = [] } = (await res.json()) as {
          sendAs?: {
            sendAsEmail?: string;
            isPrimary?: boolean;
            verificationStatus?: string;
            smtpMsa?: unknown;
          }[];
        };
        // An alias relayed through another SMTP service is not the founder's mailbox.
        return sendAs.some(
          (a) =>
            a.sendAsEmail?.toLowerCase() === OUTREACH_FROM &&
            (a.isPrimary || (a.verificationStatus === "accepted" && !a.smtpMsa)),
        );
      } catch (e) {
        console.error("Outreach mailbox check failed", e);
        return false;
      }
    },
    async send(raw) {
      try {
        const res = await fetch(`${GATEWAY}/users/me/messages/send`, {
          method: "POST",
          headers,
          body: JSON.stringify({ raw }),
          signal: AbortSignal.timeout(20000),
        });
        if (res.ok) return "sent";
        console.error("Outreach send failed", res.status, await res.text());
        // A client error means nothing was accepted. Timeouts and server errors are ambiguous.
        return res.status >= 400 && res.status < 500 && res.status !== 408
          ? "refused"
          : "unknown";
      } catch (e) {
        console.error("Outreach send outcome unknown", e);
        return "unknown";
      }
    },
  };
}
