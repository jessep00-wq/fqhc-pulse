import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertFounder } from "@/lib/sales/salesOperations.server";
import { GOVERNANCE_IDS } from "./governanceModel";

export const getGovernanceRegister = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertFounder(context.supabase, context.userId);
    const { governanceRegister } = await import("./governance.server");
    return governanceRegister();
  });
export const getGovernanceDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ id: z.enum(GOVERNANCE_IDS) })
      .strict()
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    await assertFounder(context.supabase, context.userId);
    const { governanceDocument } = await import("./governance.server");
    return governanceDocument(data.id);
  });
