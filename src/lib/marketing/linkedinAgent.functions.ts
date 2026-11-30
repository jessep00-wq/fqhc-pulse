// LinkedIn Content Agent: drafts posts and outreach notes for founder review. Founder admins only.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertFounder } from "@/lib/sales/salesOperations.server";
import { z } from "zod";
import { postContentSchema } from "./linkedinPostModel";

export const TOPICS = [
  "HRSA audit readiness",
  "UDS hypertension control",
  "PDSA cycles in community health",
  "Clinical nurse perspective on quality",
] as const;

export const generateLinkedInPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { topic?: string; count?: number; notes?: string }) => ({
      topic: String(input?.topic || TOPICS[0]).slice(0, 120),
      count: Math.min(5, Math.max(1, Number(input?.count) || 3)),
      notes: String(input?.notes || "").slice(0, 500),
    }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertFounder(supabase, userId);
    const { draftPosts } = await import("./linkedinAgent.server");
    const res = await draftPosts({ ...data, createdBy: userId });
    if (!res.ok) return { ok: false as const, error: res.error };
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("marketing_posts")
      .insert(res.rows);
    if (error)
      return { ok: false as const, error: "Could not save the drafts." };
    return { ok: true as const, created: res.rows.length };
  });

export const generateOutreachNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      name?: string;
      title?: string;
      center?: string;
      focus?: string;
    }) => ({
      name: String(input?.name || "").slice(0, 80),
      title: String(input?.title || "").slice(0, 120),
      center: String(input?.center || "").slice(0, 160),
      focus: String(input?.focus || "").slice(0, 400),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertFounder(context.supabase, context.userId);
    const { draftOutreach } = await import("./linkedinAgent.server");
    return draftOutreach(data);
  });

// Publishes one approved ("ready") post to the founder's own LinkedIn profile. Never runs automatically.
export const publishLinkedInPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.number().int().positive(),
        confirm: z.literal(true),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertFounder(supabase, userId);
    const { marketingSchemaReady } =
      await import("./marketingOperations.server");
    if (!(await marketingSchemaReady(supabase)))
      return {
        ok: false as const,
        error:
          "Durable LinkedIn safeguards are not applied. Publishing is blocked; use Copy for manual review.",
      };
    const { publishApprovedPost } = await import("./linkedinPublish.server");
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    return publishApprovedPost(supabase, supabaseAdmin, data);
  });

export const getMarketingPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { readMarketing } = await import("./marketingOperations.server");
    return readMarketing(context.supabase);
  });
export const reviewMarketingPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.number().int().positive(),
        action: z.enum(["edit", "approve", "archive", "restore"]),
        content: postContentSchema.optional(),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { reviewMarketing } = await import("./marketingOperations.server");
    return reviewMarketing(context.supabase, {
      id: data.id,
      revision: data.revision,
      action: data.action,
      ...(data.content ? { content: data.content } : {}),
    });
  });
export const recordManualLinkedInPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.number().int().positive(),
        confirm: z.literal(true),
        url: z.string().url().nullable(),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { marketingSchemaReady } =
      await import("./marketingOperations.server");
    if (!(await marketingSchemaReady(context.supabase)))
      throw new Error("Manual recording awaits durable safeguards.");
    const { error } = await context.supabase.rpc(
      "marketing_record_manual" as never,
      {
        p_id: data.id,
        p_revision: data.revision,
        p_confirm: data.confirm,
        p_url: data.url,
      } as never,
    );
    if (error) throw new Error(`Manual record refused: ${error.message}`);
    return { ok: true as const };
  });
export const reconcileLinkedInPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        revision: z.number().int().positive(),
        confirm: z.literal(true),
        outcome: z.enum(["manual_post_exists", "confirmed_absent"]),
        url: z.string().url().nullable(),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { marketingSchemaReady } =
      await import("./marketingOperations.server");
    if (!(await marketingSchemaReady(context.supabase)))
      throw new Error("Reconciliation awaits durable safeguards.");
    const { error } = await context.supabase.rpc(
      "marketing_reconcile_publication" as never,
      {
        p_id: data.id,
        p_revision: data.revision,
        p_confirm: data.confirm,
        p_outcome: data.outcome,
        p_url: data.url,
      } as never,
    );
    if (error) throw new Error(`Reconciliation refused: ${error.message}`);
    return { ok: true as const };
  });
