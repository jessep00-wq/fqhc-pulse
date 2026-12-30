import { describe, it, expect, vi } from "vitest";
const h = vi.hoisted(() => ({ marker: { auth: true } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: h.marker,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: (input: unknown) => unknown = (v) => v;
    let middleware: unknown[] = [];
    const b = {
      middleware: (m: unknown[]) => {
        middleware = m;
        return b;
      },
      inputValidator: (v: (input: unknown) => unknown) => {
        validator = v;
        return b;
      },
      handler: (handler: (args: unknown) => unknown) =>
        Object.assign(
          async (args: {
            context?: { userId?: string; supabase?: unknown };
            data?: unknown;
          }) => {
            if (!middleware.includes(h.marker) || !args.context?.userId)
              throw new Error("Unauthorized");
            return handler({ ...args, data: validator(args.data) });
          },
          { middleware },
        ),
    };
    return b;
  },
}));
import {
  getSalesInbound,
  getSalesAccounts,
  mutateSales,
  getApprovedOutreach,
  promoteSalesLead,
  getOutreachStatus,
  sendApprovedOutreach,
} from "./sales.functions";
const endpoints = [
  getSalesInbound,
  getSalesAccounts,
  mutateSales,
  getApprovedOutreach,
  promoteSalesLead,
  getOutreachStatus,
  sendApprovedOutreach,
];
const inputs = [
  undefined,
  undefined,
  {
    table: "sales_prospects",
    operation: "insert",
    values: { name: "x" },
    filters: [],
  },
  { ids: ["11111111-1111-1111-1111-111111111111"] },
  {
    source: "contact_submissions",
    sourceId: "11111111-1111-1111-1111-111111111111",
  },
  undefined,
  {
    id: "11111111-1111-1111-1111-111111111111",
    revision: "2026-12-30T00:00:00Z",
    to: "a@example.org",
    address: "PO Box 1, Fulton, MS",
  },
];
type EndpointCall = (input: {
  data?: unknown;
  context?: { userId: string; supabase: unknown };
}) => Promise<unknown>;
describe("every Sales RPC authorization boundary", () => {
  for (const [i, endpoint] of endpoints.entries()) {
    it(`endpoint ${i + 1} denies anonymous callers before reads or writes`, async () => {
      await expect(
        (endpoint as unknown as EndpointCall)({ data: inputs[i] }),
      ).rejects.toThrow("Unauthorized");
    });
    it(`endpoint ${i + 1} denies tenant and support users before privileged imports`, async () => {
      const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
      const from = vi.fn();
      await expect(
        (endpoint as unknown as EndpointCall)({
          context: { userId: "tenant", supabase: { rpc, from } },
          data: inputs[i],
        }),
      ).rejects.toThrow("Forbidden");
      expect(from).not.toHaveBeenCalled();
      expect(rpc).toHaveBeenCalledWith("is_founder_admin", {
        _user_id: "tenant",
      });
    });
  }
});
