const GATEWAY_URL = "https://connector-gateway.lovable.dev/linkedin";

export async function publishToLinkedIn(text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const linkedinKey = process.env.LINKEDIN_API_KEY;
  if (!lovableKey || !linkedinKey) return { ok: false, error: "LinkedIn is not connected." };
  const headers = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": linkedinKey };
  const me = await fetch(`${GATEWAY_URL}/v2/userinfo`, { headers });
  if (!me.ok) {
    console.error(`LinkedIn userinfo failed [${me.status}]: ${await me.text()}`);
    return { ok: false, error: "Could not reach your LinkedIn account. Try reconnecting LinkedIn." };
  }
  const { sub } = (await me.json()) as { sub?: string };
  if (!sub) return { ok: false, error: "Could not identify your LinkedIn profile." };
  const res = await fetch(`${GATEWAY_URL}/v2/ugcPosts`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json", "X-Restli-Protocol-Version": "2.0.0" },
    body: JSON.stringify({
      author: `urn:li:person:${sub}`,
      lifecycleState: "PUBLISHED",
      specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: text.slice(0, 3000) }, shareMediaCategory: "NONE" } },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    }),
  });
  if (!res.ok) {
    console.error(`LinkedIn post failed [${res.status}]: ${await res.text()}`);
    return { ok: false, error: `LinkedIn did not accept the post (error ${res.status}).` };
  }
  return { ok: true };
}
