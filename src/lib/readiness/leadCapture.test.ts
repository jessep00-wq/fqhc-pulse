import { beforeEach, expect, it, vi } from "vitest";
import { contactPayload, leadSchema, HRSA_GUIDES } from "./leadCapture";
import { READINESS_QUESTIONS } from "./questions";

const h = vi.hoisted(() => ({
  insert: vi.fn(),
  count: 0,
  lookupError: null as unknown,
  insertError: null as unknown,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (input: unknown) => unknown;
    const builder = {
      inputValidator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler:
        (fn: (args: { data: unknown }) => unknown) =>
        async (args: { data: unknown }) =>
          fn({ data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => ({
      select: () => {
        const q = {
          eq: () => q,
          gte: async () => ({ count: h.count, error: h.lookupError }),
        };
        return q;
      },
      insert: (payload: unknown) => {
        h.insert(table, payload);
        return {
          then: (resolve: (v: unknown) => void) =>
            resolve({ error: h.insertError }),
          select: () => ({
            single: async () => ({
              data: { id: "synthetic-id" },
              error: h.insertError,
            }),
          }),
        };
      },
    }),
  },
}));
import { capturePublicLead, completeReadiness } from "./leadCapture.functions";
const call = (fn: unknown, data: unknown) =>
  (fn as (args: { data: unknown }) => Promise<unknown>)({ data });
const contact = {
  email: " Person@Clinic.org ",
  firstName: "Jane",
  source: "readiness" as const,
};
const finished = {
  email: "person@clinic.org",
  firstName: "Jane",
  healthCenter: "",
  state: "",
  answers: Object.fromEntries(READINESS_QUESTIONS.map((q) => [q.id, "yes"])),
};
beforeEach(() => {
  h.insert.mockClear();
  h.count = 0;
  h.lookupError = null;
  h.insertError = null;
});
it("captures the contact before any answers and stores no invented score", async () => {
  await expect(call(capturePublicLead, contact)).resolves.toEqual({
    saved: true,
  });
  expect(h.insert).toHaveBeenCalledWith(
    "contact_submissions",
    expect.objectContaining({
      email: "person@clinic.org",
      topic: "Readiness assessment started",
    }),
  );
  expect(h.insert.mock.calls[0]?.[1]).not.toHaveProperty("score");
});
for (const source of HRSA_GUIDES)
  it(`accepts email-only checklist capture with source ${source}`, async () => {
    await call(capturePublicLead, { email: "reader@clinic.org", source });
    expect(h.insert).toHaveBeenCalledWith(
      "contact_submissions",
      expect.objectContaining({ topic: `HRSA checklist: ${source}` }),
    );
  });
it("requires a valid email and a name for readiness, but not for guides", () => {
  expect(leadSchema.safeParse({ ...contact, email: "bad" }).success).toBe(
    false,
  );
  expect(leadSchema.safeParse({ ...contact, firstName: "" }).success).toBe(
    false,
  );
  expect(leadSchema.safeParse({ ...contact, source: "unknown" }).success).toBe(
    false,
  );
  expect(leadSchema.safeParse({ ...contact, website: "bot" }).success).toBe(
    false,
  );
  expect(contactPayload(contact).email).toBe("person@clinic.org");
});
it("deduplicates repeat contact capture for the same email and source", async () => {
  h.count = 1;
  await call(capturePublicLead, contact);
  expect(h.insert).not.toHaveBeenCalled();
});
it("fails closed on lookup and save errors", async () => {
  h.lookupError = new Error("offline");
  await expect(call(capturePublicLead, contact)).rejects.toThrow();
  expect(h.insert).not.toHaveBeenCalled();
  h.lookupError = null;
  h.insertError = new Error("offline");
  await expect(call(capturePublicLead, contact)).rejects.toThrow();
});
it("does not save or score an unfinished assessment", async () => {
  await expect(
    call(completeReadiness, { ...finished, answers: {} }),
  ).rejects.toThrow();
  expect(h.insert).not.toHaveBeenCalled();
});
it("computes completed scores on the server and returns only the new result", async () => {
  const result = await call(completeReadiness, {
    ...finished,
    score: 0,
    id: "someone-else",
  });
  expect(result).toEqual(
    expect.objectContaining({
      id: "synthetic-id",
      result: expect.objectContaining({ total: 100 }),
    }),
  );
  expect(h.insert).toHaveBeenCalledWith(
    "readiness_submissions",
    expect.objectContaining({ score: 100, tier: "audit_ready" }),
  );
});
it("limits repeated completed score requests", async () => {
  h.count = 5;
  await expect(call(completeReadiness, finished)).rejects.toThrow();
  expect(h.insert).not.toHaveBeenCalled();
});
