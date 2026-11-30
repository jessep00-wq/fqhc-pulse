import { describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ auth: {}, read: vi.fn(), doc: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: h.auth,
}));
vi.mock("./governance.server", () => ({
  governanceRegister: h.read,
  governanceDocument: h.doc,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let middleware: unknown[] = [];
    let validate: (data: unknown) => unknown = (data) => data;
    const builder = {
      middleware: (m: unknown[]) => {
        middleware = m;
        return builder;
      },
      inputValidator: (v: typeof validate) => {
        validate = v;
        return builder;
      },
      handler:
        (fn: (args: unknown) => unknown) =>
        async (args: { context?: { userId?: string }; data?: unknown }) => {
          if (!middleware.includes(h.auth) || !args.context?.userId)
            throw new Error("Unauthorized");
          return fn({ ...args, data: validate(args.data) });
        },
    };
    return builder;
  },
}));
import {
  getGovernanceRegister,
  getGovernanceDocument,
} from "./governance.functions";
type Call = (args: {
  context?: { userId: string; supabase: unknown };
  data?: unknown;
}) => Promise<unknown>;
describe("private governance permission boundaries", () => {
  for (const [name, fn] of [
    ["register", getGovernanceRegister],
    ["document", getGovernanceDocument],
  ] as const) {
    for (const role of [
      "anonymous",
      "tenant",
      "internal_support",
      "failed_role_lookup",
    ]) {
      it(`${name} denies ${role} before loading private artifacts`, async () => {
        h.read.mockClear();
        h.doc.mockClear();
        const rpc = vi.fn().mockResolvedValue({
          data: role === "failed_role_lookup",
          error: role === "failed_role_lookup" ? { message: "offline" } : null,
        });
        await expect(
          (fn as unknown as Call)({
            ...(role === "anonymous"
              ? {}
              : { context: { userId: role, supabase: { rpc } } }),
            data: { id: "terms-redline" },
          }),
        ).rejects.toThrow();
        expect(h.read).not.toHaveBeenCalled();
        expect(h.doc).not.toHaveBeenCalled();
      });
    }
    it(`${name} reads only for a verified founder`, async () => {
      h.read.mockResolvedValue([{ id: "terms-redline" }]);
      h.doc.mockResolvedValue({ text: "private draft" });
      const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
      const result = await (fn as unknown as Call)({
        context: { userId: "founder", supabase: { rpc } },
        data: { id: "terms-redline" },
      });
      expect(result).toEqual(
        name === "register"
          ? [{ id: "terms-redline" }]
          : { text: "private draft" },
      );
      expect(rpc).toHaveBeenCalledWith("is_founder_admin", {
        _user_id: "founder",
      });
    });
  }
  it("rejects traversal and arbitrary file requests", async () => {
    h.doc.mockClear();
    for (const id of ["../../.env", "corporate-records.md", "/etc/passwd"])
      await expect(
        (getGovernanceDocument as unknown as Call)({
          context: {
            userId: "founder",
            supabase: { rpc: () => ({ data: true }) },
          },
          data: { id },
        }),
      ).rejects.toThrow();
    expect(h.doc).not.toHaveBeenCalled();
  });
});
