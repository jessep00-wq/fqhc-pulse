import { afterEach, expect, it, vi } from "vitest";
import {
  publishToLinkedIn,
  publishApprovedPost,
} from "./linkedinPublish.server";
import {
  postContentSchema,
  linkedinText,
  canEditPost,
} from "./linkedinPostModel";
afterEach(() => {
  vi.unstubAllEnvs();
});
function credentials() {
  vi.stubEnv("LOVABLE_API_KEY", "fixture-only");
  vi.stubEnv("LINKEDIN_API_KEY", "fixture-only");
}
it("rejects 3001 characters without truncation or a provider request", async () => {
  const fetcher = vi.fn();
  const result = await publishToLinkedIn("x".repeat(3001), fetcher);
  expect(result).toMatchObject({ ok: false, ambiguous: false });
  expect(fetcher).not.toHaveBeenCalled();
  expect(() =>
    postContentSchema.parse({
      hook: "h",
      body: "b".repeat(2999),
      link_url: null,
      hashtags: [],
    }),
  ).toThrow(/3000/);
});
it("sends the complete approved text and retains actual provider receipt only", async () => {
  credentials();
  const text =
    "Exact hook\n\nExact body\n\nhttps://measurewise.org/readiness\n\n#FQHC";
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ sub: "fixture-person" })),
    )
    .mockResolvedValueOnce(
      new Response("", {
        status: 201,
        headers: { "x-restli-id": "urn:li:ugcPost:123" },
      }),
    );
  expect(await publishToLinkedIn(text, fetcher)).toEqual({
    ok: true,
    postId: "urn:li:ugcPost:123",
    postUrl: null,
    status: 201,
  });
  const request = fetcher.mock.calls[1]?.[1] as RequestInit;
  expect(
    JSON.parse(String(request.body)).specificContent[
      "com.linkedin.ugc.ShareContent"
    ].shareCommentary.text,
  ).toBe(text);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("marks POST timeouts, provider 500 and receipt-less success ambiguous without retry", async () => {
  credentials();
  for (const response of [
    new Error("timeout"),
    new Response("provider error", { status: 500 }),
    new Response("{}", { status: 201 }),
  ]) {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ sub: "fixture-person" })),
      );
    if (response instanceof Error) fetcher.mockRejectedValueOnce(response);
    else fetcher.mockResolvedValueOnce(response);
    expect(await publishToLinkedIn("Post", fetcher)).toMatchObject({
      ok: false,
      ambiguous: true,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  }
});
it("reports explicit provider rejection status and body, no retry", async () => {
  credentials();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ sub: "fixture-person" })),
    )
    .mockResolvedValueOnce(new Response("missing scope", { status: 403 }));
  expect(await publishToLinkedIn("Post", fetcher)).toMatchObject({
    ok: false,
    ambiguous: false,
    status: 403,
    error: expect.stringContaining("missing scope"),
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("blocks a failed claim before publishing and preserves ambiguous completion", async () => {
  const publish = vi.fn().mockResolvedValue({
    ok: false,
    ambiguous: true,
    status: null,
    error: "Unknown",
  });
  const read = {
    select: () => read,
    eq: () => read,
    single: async () => ({
      data: { hook: "Hook", body: "Body", link_url: null, hashtags: [] },
      error: null,
    }),
  };
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: null, error: { message: "stale" } })
    .mockResolvedValueOnce({ data: "attempt-id", error: null });
  const finish = vi.fn().mockResolvedValue({ error: null });
  const client = { from: () => read, rpc } as unknown as Parameters<
    typeof publishApprovedPost
  >[0];
  const admin = { rpc: finish } as unknown as Parameters<
    typeof publishApprovedPost
  >[1];
  expect(
    await publishApprovedPost(
      client,
      admin,
      { id: "post", revision: 1, confirm: true },
      publish,
    ),
  ).toMatchObject({ ok: false });
  expect(publish).not.toHaveBeenCalled();
  await publishApprovedPost(
    client,
    admin,
    { id: "post", revision: 1, confirm: true },
    publish,
  );
  expect(finish).toHaveBeenCalledWith(
    "marketing_finish_publication",
    expect.objectContaining({ p_attempt: "attempt-id", p_state: "reconcile" }),
  );
  expect(publish).toHaveBeenCalledTimes(1);
});
it("keeps ambiguous and posted records locked and validates source links", () => {
  const post = {
    id: "id",
    topic: "t",
    hook: "h",
    body: "b",
    link_url: null,
    hashtags: [],
    status: "ready" as const,
    created_at: "now",
    updated_at: "now",
    posted_at: null,
  };
  expect(canEditPost({ ...post, publication_state: "reconcile" })).toBe(false);
  expect(canEditPost({ ...post, publication_state: "publishing" })).toBe(false);
  expect(canEditPost(post)).toBe(true);
  expect(linkedinText(post)).toBe("h\n\nb");
  expect(() =>
    postContentSchema.parse({
      hook: "h",
      body: "b",
      link_url: "javascript:alert(1)",
      hashtags: [],
    }),
  ).toThrow();
});
