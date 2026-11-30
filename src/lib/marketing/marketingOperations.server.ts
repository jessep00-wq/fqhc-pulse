import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  postContentSchema,
  type LinkedInPost,
  type PostContent,
} from "./linkedinPostModel";
type Client = SupabaseClient<Database>;
export async function marketingSchemaReady(client: Client) {
  const { error } = await (client as SupabaseClient)
    .from("marketing_posts")
    .select("revision,approved_revision,publication_state")
    .limit(1);
  return !error;
}
export async function readMarketing(client: Client) {
  const ready = await marketingSchemaReady(client);
  const posts: LinkedInPost[] = [];
  for (let from = 0; from < 10000; from += 500) {
    const { data, error } = await client
      .from("marketing_posts")
      .select("*")
      .eq("channel", "linkedin")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + 499);
    if (error || !data)
      throw new Error("Marketing source unavailable; counts are not zero.");
    posts.push(...(data as LinkedInPost[]));
    if (data.length < 500)
      return {
        posts,
        safeguardsApplied: ready,
        performance: {
          status: "unavailable" as const,
          source: "LinkedIn analytics permissions/API not verified",
          checkedAt: new Date().toISOString(),
        },
      };
  }
  throw new Error("Marketing read limit reached; no partial counts shown.");
}
export async function reviewMarketing(
  client: Client,
  input: {
    id: string;
    revision: number;
    action: "edit" | "approve" | "archive" | "restore";
    content?: PostContent;
  },
) {
  if (!(await marketingSchemaReady(client)))
    throw new Error(
      "LinkedIn safeguards migration is not applied. Review and Copy remain available; saved edits and approval are blocked.",
    );
  const { error } = await (client as SupabaseClient).rpc(
    "marketing_review_post",
    {
      p_id: input.id,
      p_revision: input.revision,
      p_action: input.action,
      p_content: input.content ? postContentSchema.parse(input.content) : null,
    },
  );
  if (error) throw new Error(`Post change refused: ${error.message}`);
  return { ok: true as const };
}
