import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { StoreShareMetadata } from "./storeShareMetadata";

const inputSchema = z.object({
  kind: z.enum(["product", "bundle"]),
  slug: z
    .string()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

const columns =
  "slug,name,short_description,price_cents,currency,hero_image_url";

export const getStoreShareMetadata = createServerFn({ method: "GET" })
  .inputValidator((input) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<StoreShareMetadata | null> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key)
      throw new Error("Store metadata is temporarily unavailable.");

    const supabasePublic = createClient<Database>(url, key, {
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (
            key.startsWith("sb_") &&
            headers.get("Authorization") === `Bearer ${key}`
          ) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const query =
      data.kind === "bundle"
        ? supabasePublic.from("store_bundles").select(columns)
        : supabasePublic.from("store_products").select(columns);
    const { data: item, error } = await query
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();

    if (error) throw new Error("Store metadata is temporarily unavailable.");
    if (!item) return null;

    return {
      slug: item.slug,
      name: item.name,
      description: item.short_description ?? item.name,
      priceCents: item.price_cents,
      currency: item.currency,
      heroImageUrl: item.hero_image_url,
    };
  });
