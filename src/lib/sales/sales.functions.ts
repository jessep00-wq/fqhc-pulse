// Sales Command Center server reads. Founder admins only; checked on every call.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertFounder(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("is_founder_admin", { _user_id: userId });
  if (error || data !== true) throw new Error("Forbidden");
}

export const getSalesInbound = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadInbound } = await import("./sales.server");
    return loadInbound(supabaseAdmin);
  });

export const getSalesAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadAccounts } = await import("./sales.server");
    return loadAccounts(supabaseAdmin);
  });
