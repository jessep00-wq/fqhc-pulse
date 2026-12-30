import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mergeSettings, normalizeEmail, type SalesSettings } from "./salesModel";
import { assertRecipientAllowed } from "./salesOperations.server";
import {
  DELIVERY_UNCONFIRMED,
  OUTREACH_DAILY_LIMIT,
  isMailingAddress,
  outreachBody,
  rawOutreachEmail,
  sentInLastDay,
} from "./outreachEmail";
import type { OutreachMailer } from "./outreachMailer.server";

type Client = SupabaseClient<Database>;
type Change = Database["public"]["Tables"]["sales_outreach_drafts"]["Update"];

async function readAddress(client: Client) {
  const { data, error } = await client
    .from("sales_settings")
    .select("value")
    .eq("key", "main")
    .maybeSingle();
  if (error) throw new Error("Sales settings are unavailable. Nothing was sent.");
  return mergeSettings((data?.value ?? null) as Partial<SalesSettings> | null)
    .outreachAddress;
}
async function countToday(client: Client) {
  const { data, error } = await client
    .from("sales_outreach_drafts")
    .select("status,channel,sent_at,updated_at,rejected_reason")
    .in("status", ["sent", "approved"])
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("The daily limit could not be checked.");
  return sentInLastDay(data, new Date());
}

export async function outreachStatus(client: Client, mailer: OutreachMailer) {
  const [address, sentToday, mailbox] = await Promise.all([
    readAddress(client),
    countToday(client),
    mailer.ready(),
  ]);
  return { mailbox, address: isMailingAddress(address) ? address : null, sentToday };
}

/** One confirmed click sends one message. Every step is tied to the revision the founder saw. */
export async function sendOutreach(
  client: Client,
  admin: Client,
  userId: string,
  input: { id: string; revision: string; to: string; address: string },
  mailer: OutreachMailer,
) {
  const { data: d, error } = await client
    .from("sales_outreach_drafts")
    .select("*")
    .eq("id", input.id)
    .single();
  if (error || !d) throw new Error("Draft unavailable");
  if (d.updated_at !== input.revision)
    throw new Error("Draft changed; reload and review it again");
  if (!["draft", "in_review", "approved"].includes(d.status))
    throw new Error("This message cannot be sent");
  if (d.rejected_reason === DELIVERY_UNCONFIRMED)
    throw new Error(DELIVERY_UNCONFIRMED);
  if (d.channel !== "email" || !d.contact_id)
    throw new Error("Choose an email recipient first");
  const subject = d.subject?.trim();
  if (!subject) throw new Error("Add a subject first");
  const address = await readAddress(client);
  if (!isMailingAddress(address) || address !== input.address)
    throw new Error("Check your mailing address in Setup, then review again");
  if (!(await mailer.ready()))
    throw new Error("The jessica@measurewise.org mailbox is not connected");

  let revision = d.updated_at;
  const change = async (values: Change) => {
    const { data, error: e } = await client
      .from("sales_outreach_drafts")
      .update(values)
      .eq("id", d.id)
      .eq("updated_at", revision)
      .select("*");
    const row = data?.[0];
    if (e || !row) return false;
    revision = row.updated_at;
    return true;
  };
  await assertRecipientAllowed(client, admin, d.prospect_id, d.contact_id, "email");
  if (
    d.status !== "approved" &&
    !(await change({ status: "approved", rejected_reason: null }))
  )
    throw new Error("Draft could not be approved. Nothing was sent.");
  // Claim before contacting the provider. Only one caller can match this revision.
  if (!(await change({ rejected_reason: DELIVERY_UNCONFIRMED })))
    throw new Error("Draft changed; reload and review it again");

  let raw: string;
  try {
    // Repeat after the claim so a new opt-out, address change or parallel send is caught.
    await assertRecipientAllowed(client, admin, d.prospect_id, d.contact_id, "email");
    const { data: c, error: ce } = await client
      .from("sales_contacts")
      .select("email")
      .eq("id", d.contact_id)
      .single();
    if (ce || !c?.email || normalizeEmail(c.email) !== normalizeEmail(input.to))
      throw new Error("The recipient changed; review it again");
    if ((await countToday(client)) > OUTREACH_DAILY_LIMIT)
      throw new Error(
        `Daily limit reached: ${OUTREACH_DAILY_LIMIT} outreach emails in 24 hours`,
      );
    raw = rawOutreachEmail({
      to: c.email.trim(),
      subject,
      text: outreachBody(d.body, address),
    });
  } catch (e) {
    await change({ rejected_reason: null });
    throw e;
  }

  const result = await mailer.send(raw);
  if (result === "refused") {
    await change({ rejected_reason: null });
    throw new Error("The mailbox refused this message. Nothing was sent.");
  }
  if (result === "unknown") throw new Error(DELIVERY_UNCONFIRMED);
  if (!(await change({ status: "sent", rejected_reason: null })))
    throw new Error(
      "The email was sent, but it could not be recorded. Do not send it again; use I sent this.",
    );
  const { error: noteError } = await client.from("sales_notes").insert({
    prospect_id: d.prospect_id,
    body: `Outreach email sent to ${input.to}: ${subject}`,
    created_by: userId,
  });
  if (noteError) console.error("Outreach note not saved", noteError.message);
  return { sent: true };
}
