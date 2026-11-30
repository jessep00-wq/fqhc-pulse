import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertFounder } from "@/lib/sales/salesOperations.server";

export const getWorkforceAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    return { allowed: true as const };
  });

export const getWorkforceEvidence = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { loadWorkforce } = await import("./workforce.server");
    return loadWorkforce(context.supabase, supabaseAdmin);
  });
