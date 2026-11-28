import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { normalizeEmail } from "./salesModel";
import { validateRows, type SalesMutation } from "./salesValidation";

type Client = SupabaseClient<Database>;
export async function assertFounder(client: Client, userId: string) {
  const { data, error } = await client.rpc("is_founder_admin", {
    _user_id: userId,
  });
  if (error || data !== true) throw new Error("Forbidden");
}
export async function assertRecipientAllowed(
  client: Client,
  admin: Client,
  prospectId: string,
  contactId: string | null,
  channel: string,
) {
  const { data: p, error: pe } = await client
    .from("sales_prospects")
    .select("id,opted_out_at")
    .eq("id", prospectId)
    .single();
  if (pe || !p || p.opted_out_at)
    throw new Error("Prospect unavailable or opted out");
  if (!contactId)
    throw new Error("Choose a recipient before approving outreach");
  const { data: c, error: ce } = await client
    .from("sales_contacts")
    .select("*")
    .eq("id", contactId)
    .single();
  if (ce || !c || c.prospect_id !== prospectId || c.opted_out_at)
    throw new Error("Recipient unavailable, mismatched or opted out");
  const email = normalizeEmail(c.email);
  if (channel === "email" && !email)
    throw new Error("Email outreach requires a recipient email");
  if (email) {
    const suppression: { email: string | null; domain: string | null }[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await client
        .from("sales_suppressions")
        .select("id,email,domain")
        .order("id")
        .range(from, from + 499);
      if (error || from >= 50000)
        throw new Error("Suppression check unavailable; outreach blocked");
      suppression.push(...(data ?? []));
      if ((data?.length ?? 0) < 500) break;
    }
    const { data: global, error: ge } = await admin
      .from("suppressed_emails")
      .select("email")
      .ilike("email", email)
      .limit(1);
    if (ge) throw new Error("Suppression check unavailable; outreach blocked");
    const domain = email.split("@")[1];
    if (
      global?.length ||
      suppression?.some(
        (s) =>
          normalizeEmail(s.email) === email ||
          s.domain?.trim().toLowerCase() === domain,
      )
    )
      throw new Error("Recipient is suppressed");
  }
}
export async function writeSales(
  client: Client,
  admin: Client,
  userId: string,
  input: SalesMutation,
) {
  const rows = validateRows(input);
  if (input.table === "sales_prospects" && input.operation === "insert") {
    const key = (r: Record<string, unknown>) =>
      `${String(r["kind"] ?? "prospect")}|${String(r["name"] ?? "")
        .trim()
        .toLowerCase()}|${String(r["state"] ?? "")
        .trim()
        .toUpperCase()}|${String(r["source_url"] ?? "").trim()}`;
    const keys = new Set(rows.map(key));
    if (keys.size !== rows.length)
      throw new Error(
        "Duplicate prospect rows in this import; no records were saved",
      );
    for (let from = 0; ; from += 500) {
      const { data, error } = await client
        .from("sales_prospects")
        .select("kind,name,state,source_url")
        .order("id")
        .range(from, from + 499);
      if (error || from >= 50000)
        throw new Error("Duplicate check unavailable; no records were saved");
      if (data?.some((r) => keys.has(key(r))))
        throw new Error(
          "This sourced prospect already exists. Review the existing record; no records were merged or saved.",
        );
      if ((data?.length ?? 0) < 500) break;
    }
  }
  const id = input.filters.find((f) => f.column === "id")?.value;
  if (input.operation === "update" && typeof id !== "string")
    throw new Error("Select a record by ID");
  if (
    input.operation === "delete" &&
    (!input.filters.some((f) => f.column === "linked_organization_id") ||
      !input.filters.some((f) => f.column === "milestone_day"))
  )
    throw new Error("Select a single onboarding milestone");
  for (const r of rows)
    if (
      "created_by" in r ||
      (input.operation === "insert" &&
        [
          "sales_prospects",
          "sales_notes",
          "sales_tasks",
          "sales_outreach_drafts",
        ].includes(input.table))
    )
      r["created_by"] = userId;
  if (input.table === "sales_outreach_drafts") {
    for (const r of rows) {
      if (
        input.operation === "insert" &&
        r["status"] &&
        r["status"] !== "draft"
      )
        throw new Error("New outreach must start as a draft");
      if (input.operation === "update" && typeof id === "string") {
        const { data: before, error } = await client
          .from("sales_outreach_drafts")
          .select("*")
          .eq("id", id)
          .single();
        if (error || !before) throw new Error("Draft unavailable");
        if (before.status === "sent")
          throw new Error("Sent outreach is immutable");
        if (
          !input.filters.some(
            (f) => f.column === "updated_at" && f.value === before.updated_at,
          )
        )
          throw new Error("Draft changed; reload before editing");
        const after = { ...before, ...r } as typeof before;
        const edited = (
          ["subject", "body", "channel", "contact_id", "prospect_id"] as const
        ).some((key) => before[key] !== after[key]);
        if (edited) r["status"] = "draft";
        else if (after.status === "sent" && before.status !== "approved")
          throw new Error("Only approved outreach may be recorded as sent");
        if (!edited && ["approved", "sent"].includes(after.status))
          await assertRecipientAllowed(
            client,
            admin,
            after.prospect_id,
            after.contact_id,
            after.channel,
          );
      }
    }
  }
  // The table and operation are a validated closed set. RLS still applies as the caller.
  const table = (client as SupabaseClient).from(input.table);
  let query =
    input.operation === "insert"
      ? table.insert(rows)
      : input.operation === "upsert"
        ? table.upsert(rows, {
            onConflict:
              input.table === "sales_onboarding_checks"
                ? "linked_organization_id,milestone_day"
                : "key",
          })
        : input.operation === "update"
          ? table.update(rows[0])
          : table.delete();
  for (const f of input.filters) query = query.eq(f.column, f.value);
  const { data, error } = await query.select("*");
  if (error)
    throw new Error("Sales change could not be saved. Reload and try again.");
  if (input.operation === "update" && !data?.length)
    throw new Error("Record changed or is unavailable; reload before saving");
  return { data, error: null };
}
export async function exportOutreach(
  client: Client,
  admin: Client,
  ids: string[],
) {
  const { data, error } = await client
    .from("sales_outreach_drafts")
    .select("*")
    .in("id", ids)
    .eq("status", "approved");
  if (error || data?.length !== ids.length)
    throw new Error(
      "Only currently approved outreach can be copied or exported",
    );
  for (const d of data)
    await assertRecipientAllowed(
      client,
      admin,
      d.prospect_id,
      d.contact_id,
      d.channel,
    );
  return data;
}
