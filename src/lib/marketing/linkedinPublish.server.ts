import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { linkedinText, postContentSchema } from "./linkedinPostModel";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/linkedin";
type Outcome =
  | { ok: true; postId: string; postUrl: string | null; status: number }
  | { ok: false; error: string; ambiguous: boolean; status: number | null };

export async function publishToLinkedIn(
  text: string,
  request: typeof fetch = fetch,
): Promise<Outcome> {
  if (!text.trim() || text.length > 3000)
    return {
      ok: false,
      error: "LinkedIn requires 1 to 3000 characters. Nothing is truncated.",
      ambiguous: false,
      status: null,
    };
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const linkedinKey = process.env["LINKEDIN_API_KEY"];
  if (!lovableKey || !linkedinKey)
    return {
      ok: false,
      error: "LinkedIn is not connected.",
      ambiguous: false,
      status: null,
    };
  const headers = {
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": linkedinKey,
  };
  let sub: string;
  try {
    const me = await request(`${GATEWAY_URL}/v2/userinfo`, { headers });
    if (!me.ok) {
      const body = await me.text();
      console.error(`LinkedIn identity failed [${me.status}]: ${body}`);
      return {
        ok: false,
        error: `LinkedIn identity failed [${me.status}]: ${body}`,
        ambiguous: false,
        status: me.status,
      };
    }
    const identity = (await me.json()) as { sub?: unknown };
    if (typeof identity.sub !== "string" || !identity.sub)
      return {
        ok: false,
        error: "LinkedIn profile identity unavailable.",
        ambiguous: false,
        status: null,
      };
    sub = identity.sub;
  } catch {
    return {
      ok: false,
      error: "LinkedIn identity unavailable; no post request made.",
      ambiguous: false,
      status: null,
    };
  }
  try {
    const res = await request(`${GATEWAY_URL}/v2/ugcPosts`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        author: `urn:li:person:${sub}`,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text },
            shareMediaCategory: "NONE",
          },
        },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`LinkedIn publication failed [${res.status}]: ${body}`);
      return {
        ok: false,
        error: `LinkedIn publication failed [${res.status}]: ${body}`,
        ambiguous: res.status >= 500 || res.status === 408,
        status: res.status,
      };
    }
    const raw = await res.text();
    let payload: { id?: unknown; url?: unknown } = {};
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch {
      /* Receipt header may still establish publication. */
    }
    const id =
      res.headers.get("x-restli-id") ??
      (typeof payload.id === "string" ? payload.id : null);
    const url =
      typeof payload.url === "string" &&
      /^https:\/\/www\.linkedin\.com\//.test(payload.url)
        ? payload.url
        : null;
    if (!id)
      return {
        ok: false,
        error:
          "LinkedIn accepted the request without a usable receipt. Reconcile before any new attempt.",
        ambiguous: true,
        status: res.status,
      };
    return { ok: true, postId: id, postUrl: url, status: res.status };
  } catch {
    return {
      ok: false,
      error:
        "Publication outcome unknown. Check LinkedIn and reconcile; do not repost automatically.",
      ambiguous: true,
      status: null,
    };
  }
}

export async function publishApprovedPost(
  client: SupabaseClient<Database>,
  admin: SupabaseClient<Database>,
  input: { id: string; revision: number; confirm: true },
  publish = publishToLinkedIn,
) {
  const { data: post, error } = await client
    .from("marketing_posts")
    .select("*")
    .eq("id", input.id)
    .single();
  if (error || !post) return { ok: false as const, error: "Post unavailable." };
  const content = postContentSchema.safeParse({
    hook: post.hook,
    body: post.body,
    link_url: post.link_url,
    hashtags: post.hashtags,
  });
  if (!content.success)
    return {
      ok: false as const,
      error: content.error.issues.map((issue) => issue.message).join("; "),
    };
  const { data: attempt, error: claimError } = await (
    client as SupabaseClient
  ).rpc("marketing_claim_publication", {
    p_id: input.id,
    p_revision: input.revision,
    p_confirm: input.confirm,
  });
  if (claimError || typeof attempt !== "string")
    return {
      ok: false as const,
      error:
        "Approved revision changed or publication was already attempted. Reload and reconcile.",
    };
  // After claim, every outcome is durable or remains publishing for manual reconciliation.
  const result = await publish(linkedinText(content.data));
  const { error: completionError } = await (admin as SupabaseClient).rpc(
    "marketing_finish_publication",
    {
      p_attempt: attempt,
      p_state: result.ok
        ? "verified"
        : result.ambiguous
          ? "reconcile"
          : "rejected",
      p_provider_id: result.ok ? result.postId : null,
      p_provider_url: result.ok ? result.postUrl : null,
      p_status: result.status,
      p_error: result.ok
        ? null
        : result.ambiguous
          ? "unknown_outcome"
          : "provider_rejected",
    },
  );
  if (completionError)
    return {
      ok: false as const,
      error:
        "Attempt receipt could not be saved. Reconcile LinkedIn; do not repost.",
    };
  return result.ok
    ? { ok: true as const, postId: result.postId, postUrl: result.postUrl }
    : { ok: false as const, error: result.error };
}
