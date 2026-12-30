// Sales Command Center server reads. Founder admins only; checked on every call.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { z } from "zod";
import { mutationSchema } from "./salesValidation";
import { assertFounder } from "./salesOperations.server";

export const getSalesInbound = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { loadInbound } = await import("./sales.server");
    return loadInbound(supabaseAdmin);
  });

export const getSalesAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { loadAccounts } = await import("./sales.server");
    return loadAccounts(supabaseAdmin);
  });

export const mutateSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mutationSchema.parse(input))
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { writeSales } = await import("./salesOperations.server");
    return writeSales(context.supabase, supabaseAdmin, context.userId, data);
  });

export const getApprovedOutreach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ ids: z.array(z.string().uuid()).min(1).max(500) })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { exportOutreach } = await import("./salesOperations.server");
    return exportOutreach(context.supabase, supabaseAdmin, [
      ...new Set(data.ids),
    ]);
  });

export const getOutreachStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { gmailMailer } = await import("./outreachMailer.server");
    const { outreachStatus } = await import("./outreachSend.server");
    return outreachStatus(context.supabase, gmailMailer());
  });

export const sendApprovedOutreach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.string().datetime({ offset: true }),
        to: z.string().trim().email().max(320),
        address: z.string().min(1).max(300),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { gmailMailer } = await import("./outreachMailer.server");
    const { sendOutreach } = await import("./outreachSend.server");
    return sendOutreach(
      context.supabase,
      supabaseAdmin,
      context.userId,
      data,
      gmailMailer(),
    );
  });

export const promoteSalesLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        source: z.enum([
          "contact_submissions",
          "readiness_submissions",
          "playbook_leads",
          "store_waitlist_signups",
          "trial",
        ]),
        sourceId: z.string().uuid(),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    // Transactional source-linked promotion is deliberately unavailable until the reviewed DB repair is approved.
    const { data: id, error } = await context.supabase.rpc(
      "sales_promote_inbound" as never,
      { p_source: data.source, p_source_id: data.sourceId } as never,
    );
    if (error)
      throw new Error(
        "Safe lead promotion needs the pending database repair approved first.",
      );
    return { id };
  });
