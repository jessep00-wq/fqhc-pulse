import { expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  auth: {},
  ready: vi.fn(),
  read: vi.fn(),
  review: vi.fn(),
  publish: vi.fn(),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: h.auth,
}));
vi.mock("./marketingOperations.server", () => ({
  marketingSchemaReady: h.ready,
  readMarketing: h.read,
  reviewMarketing: h.review,
}));
vi.mock("./linkedinPublish.server", () => ({ publishApprovedPost: h.publish }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let m: unknown[] = [];
    let v: (input: unknown) => unknown = (x) => x;
    const b = {
      middleware: (value: unknown[]) => {
        m = value;
        return b;
      },
      inputValidator: (value: typeof v) => {
        v = value;
        return b;
      },
      handler:
        (fn: (args: unknown) => unknown) =>
        async (args: { context?: { userId?: string }; data?: unknown }) => {
          if (!m.includes(h.auth) || !args.context?.userId)
            throw new Error("Unauthorized");
          return fn({ ...args, data: v(args.data) });
        },
    };
    return b;
  },
}));
import {
  getMarketingPosts,
  reviewMarketingPost,
  publishLinkedInPost,
  recordManualLinkedInPost,
  reconcileLinkedInPost,
} from "./linkedinAgent.functions";
type Call = (args: {
  context?: { userId: string; supabase: unknown };
  data?: unknown;
}) => Promise<unknown>;
const id = "11111111-1111-1111-1111-111111111111";
const cases = [
  ["read", getMarketingPosts, {}],
  ["review", reviewMarketingPost, { id, revision: 1, action: "approve" }],
  ["publish", publishLinkedInPost, { id, revision: 1, confirm: true }],
  [
    "manual",
    recordManualLinkedInPost,
    { id, revision: 1, confirm: true, url: null },
  ],
  [
    "reconcile",
    reconcileLinkedInPost,
    { id, revision: 1, confirm: true, url: null, outcome: "confirmed_absent" },
  ],
] as const;
for (const [name, fn, data] of cases)
  for (const role of [
    "anonymous",
    "tenant",
    "internal_support",
    "role_error",
  ]) {
    it(`${name} independently denies ${role}`, async () => {
      h.publish.mockClear();
      h.read.mockClear();
      h.review.mockClear();
      h.ready.mockClear();
      const rpc = vi.fn().mockResolvedValue({
        data: role === "role_error",
        error: role === "role_error" ? { message: "offline" } : null,
      });
      await expect(
        (fn as unknown as Call)({
          ...(role === "anonymous"
            ? {}
            : { context: { userId: role, supabase: { rpc } } }),
          data,
        }),
      ).rejects.toThrow();
      expect(h.publish).not.toHaveBeenCalled();
      expect(h.read).not.toHaveBeenCalled();
      expect(h.review).not.toHaveBeenCalled();
      expect(h.ready).not.toHaveBeenCalled();
    });
  }
it("blocks publishing before any provider request when durable migration is absent", async () => {
  h.ready.mockResolvedValue(false);
  h.publish.mockClear();
  const result = await (publishLinkedInPost as unknown as Call)({
    context: {
      userId: "founder",
      supabase: { rpc: async () => ({ data: true, error: null }) },
    },
    data: { id, revision: 1, confirm: true },
  });
  expect(result).toMatchObject({
    ok: false,
    error: expect.stringContaining("not applied"),
  });
  expect(h.publish).not.toHaveBeenCalled();
});
it("requires explicit true confirmation and exact revision input before publishing", async () => {
  const context = {
    userId: "founder",
    supabase: { rpc: async () => ({ data: true, error: null }) },
  };
  for (const data of [
    { id, revision: 1, confirm: false },
    { id, confirm: true },
    { id, revision: 1, confirm: true, other: "bypass" },
  ])
    await expect(
      (publishLinkedInPost as unknown as Call)({ context, data }),
    ).rejects.toThrow();
});
