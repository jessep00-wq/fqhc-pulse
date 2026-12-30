import { z } from "zod";
import { STAGES, safeWebUrl } from "./salesModel";

const text = z.string().trim().min(1).max(20000);
const nullableText = z.string().trim().max(20000).nullable();
const url = z
  .string()
  .trim()
  .refine((v) => safeWebUrl(v) !== null, "Use an http or https source URL")
  .nullable();
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Invalid calendar date")
  .nullable();
const uuid = z.string().uuid();
const money = z.number().int().min(0).max(2147483647).nullable();
const time = z.string().datetime({ offset: true }).nullable();
const planNumbers = z
  .object({
    solo: z.number().finite().nonnegative(),
    multi: z.number().finite().nonnegative(),
    network: z.number().finite().nonnegative(),
  })
  .strict();
export const settingsSchema = z
  .object({
    prices: planNumbers,
    annualTotals: planNumbers,
    annualPriceIds: z.array(z.string().trim().min(1).max(200)).max(100),
    targets: z
      .object({
        founding: z.number().int().nonnegative(),
        customers2027: z.number().int().nonnegative(),
        arr2027: z.number().finite().nonnegative(),
      })
      .strict(),
    weekly: z
      .object({
        prospectsResearched: z.number().int().nonnegative(),
        outreachApproved: z.number().int().nonnegative(),
        conversations: z.number().int().nonnegative(),
        demos: z.number().int().nonnegative(),
      })
      .strict(),
    checklist: z.record(z.boolean()),
    outreachAddress: z.string().trim().max(300).default(""),
  })
  .strict();
export const salesRowSchemas = {
  sales_prospects: z
    .object({
      name: text,
      kind: z.enum(["prospect", "partner"]),
      partner_type: z.enum(["pca", "hccn", "consultant", "other"]).nullable(),
      state: z
        .string()
        .regex(/^[A-Z]{2}$/)
        .nullable(),
      city: nullableText,
      site_count: z.number().int().nonnegative().max(100000).nullable(),
      is_fqhc: z.boolean().nullable(),
      website: url,
      source_url: url,
      source_date: date,
      research_notes: nullableText,
      stage: z.enum(STAGES),
      next_action: nullableText,
      next_action_due: date,
      estimated_value_cents: money,
      opted_out_at: time,
      created_by: uuid.nullable(),
    })
    .strict()
    .partial(),
  sales_contacts: z
    .object({
      prospect_id: uuid,
      full_name: text,
      title: nullableText,
      email: z.string().trim().email().max(320).nullable(),
      linkedin_url: url,
      verified_source_url: url,
      verified_at: date,
      is_decision_maker: z.boolean(),
      opted_out_at: time,
      notes: nullableText,
    })
    .strict()
    .partial(),
  sales_notes: z
    .object({ prospect_id: uuid, body: text, created_by: uuid.nullable() })
    .strict()
    .partial(),
  sales_tasks: z
    .object({
      prospect_id: uuid.nullable(),
      title: text,
      due_date: date,
      done_at: time,
      created_by: uuid.nullable(),
    })
    .strict()
    .partial(),
  sales_outreach_drafts: z
    .object({
      prospect_id: uuid,
      contact_id: uuid.nullable(),
      channel: z.enum(["email", "linkedin", "phone", "other"]),
      subject: nullableText,
      body: text,
      status: z.enum(["draft", "in_review", "approved", "rejected", "sent"]),
      rejected_reason: nullableText,
      created_by: uuid.nullable(),
    })
    .strict()
    .partial(),
  sales_suppressions: z
    .object({
      email: z
        .string()
        .trim()
        .email()
        .transform((v) => v.toLowerCase()),
      domain: z
        .string()
        .trim()
        .regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i)
        .transform((v) => v.toLowerCase()),
      reason: nullableText,
    })
    .strict()
    .partial(),
  sales_onboarding_checks: z
    .object({
      linked_organization_id: uuid,
      milestone_day: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(5),
        z.literal(7),
        z.literal(10),
        z.literal(14),
      ]),
      note: nullableText,
    })
    .strict()
    .partial(),
  sales_settings: z
    .object({ key: z.literal("main"), value: settingsSchema, updated_at: time })
    .strict()
    .partial(),
};
export const mutationSchema = z
  .object({
    table: z.enum([
      "sales_prospects",
      "sales_contacts",
      "sales_notes",
      "sales_tasks",
      "sales_outreach_drafts",
      "sales_suppressions",
      "sales_onboarding_checks",
      "sales_settings",
    ]),
    operation: z.enum(["insert", "update", "upsert", "delete"]),
    values: z.unknown(),
    filters: z
      .array(
        z
          .object({
            column: z.enum([
              "id",
              "linked_organization_id",
              "milestone_day",
              "updated_at",
            ]),
            value: z.union([z.string(), z.number()]),
          })
          .strict(),
      )
      .max(3),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (["update", "delete"].includes(v.operation) && !v.filters.length)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "An exact record selector is required",
      });
    if (v.operation === "delete" && v.table !== "sales_onboarding_checks")
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Deletion is not supported",
      });
    if (
      v.operation === "upsert" &&
      !["sales_settings", "sales_onboarding_checks"].includes(v.table)
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Upsert is not supported",
      });
    for (const f of v.filters) {
      if (f.column === "id" || f.column === "linked_organization_id") {
        if (!uuid.safeParse(f.value).success)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid record ID",
          });
      }
      if (f.column === "updated_at" && !time.safeParse(f.value).success)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid revision",
        });
    }
  });
export type SalesMutation = z.infer<typeof mutationSchema>;
export function validateRows(input: SalesMutation) {
  if (input.operation === "delete") return [];
  const rows = Array.isArray(input.values) ? input.values : [input.values];
  if (!rows.length || rows.length > 500)
    throw new Error("Write between 1 and 500 records");
  if (input.operation === "update" && rows.length !== 1)
    throw new Error("Update exactly one record at a time");
  return rows.map((row) => {
    const parsed = salesRowSchemas[input.table].parse(row) as Record<
      string,
      unknown
    >;
    if (!Object.keys(parsed).length) throw new Error("No changes supplied");
    if (input.operation === "insert" || input.operation === "upsert") {
      const required: Record<string, string[]> = {
        sales_prospects: ["name"],
        sales_contacts: ["prospect_id", "full_name"],
        sales_notes: ["prospect_id", "body"],
        sales_tasks: ["title"],
        sales_outreach_drafts: ["prospect_id", "body"],
        sales_onboarding_checks: ["linked_organization_id", "milestone_day"],
        sales_settings: ["key", "value"],
      };
      for (const key of required[input.table] ?? [])
        if (parsed[key] == null) throw new Error(`Missing ${key}`);
    }
    if (
      input.table === "sales_suppressions" &&
      !parsed["email"] &&
      !parsed["domain"]
    )
      throw new Error("Supply an email or domain");
    if (
      input.table === "sales_contacts" &&
      parsed["is_decision_maker"] &&
      (!parsed["verified_source_url"] || !parsed["verified_at"])
    )
      throw new Error("Decision makers require a dated verified source");
    return parsed;
  });
}
