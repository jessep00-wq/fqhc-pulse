import { describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ auth: {}, load: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: h.auth,
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("./workforce.server", () => ({ loadWorkforce: h.load }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let middleware: unknown[] = [];
    const builder = {
      middleware: (m: unknown[]) => {
        middleware = m;
        return builder;
      },
      handler:
        (handler: (args: unknown) => unknown) =>
        async (args: { context?: { userId?: string } }) => {
          if (!middleware.includes(h.auth) || !args.context?.userId)
            throw new Error("Unauthorized");
          return handler(args);
        },
    };
    return builder;
  },
}));
import {
  getWorkforceAccess,
  getWorkforceEvidence,
} from "./workforce.functions";
type Call = (args: {
  context?: { userId: string; supabase: unknown };
}) => Promise<unknown>;
describe("Workforce server boundaries", () => {
  for (const [name, fn] of [
    ["gate", getWorkforceAccess],
    ["refresh", getWorkforceEvidence],
  ] as const) {
    it(`${name} denies signed-out callers`, async () => {
      h.load.mockClear();
      await expect((fn as unknown as Call)({})).rejects.toThrow("Unauthorized");
      expect(h.load).not.toHaveBeenCalled();
    });
    for (const role of ["tenant", "internal_support"])
      it(`${name} denies ${role}`, async () => {
        h.load.mockClear();
        const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
        await expect(
          (fn as unknown as Call)({
            context: { userId: role, supabase: { rpc } },
          }),
        ).rejects.toThrow("Forbidden");
        expect(h.load).not.toHaveBeenCalled();
        expect(rpc).toHaveBeenCalledWith("is_founder_admin", {
          _user_id: role,
        });
      });
    it(`${name} fails closed on role lookup errors`, async () => {
      const rpc = vi
        .fn()
        .mockResolvedValue({ data: true, error: { message: "failure" } });
      await expect(
        (fn as unknown as Call)({
          context: { userId: "founder", supabase: { rpc } },
        }),
      ).rejects.toThrow("Forbidden");
    });
    it(`${name} accepts a server-confirmed founder`, async () => {
      h.load.mockResolvedValue({ aggregate: 3 });
      const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
      const result = await (fn as unknown as Call)({
        context: { userId: "founder", supabase: { rpc } },
      });
      expect(result).toEqual(
        name === "gate" ? { allowed: true } : { aggregate: 3 },
      );
    });
  }
});
