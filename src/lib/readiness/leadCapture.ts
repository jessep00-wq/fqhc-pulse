import { z } from "zod";

export const HRSA_GUIDES = [
  "hrsa-qi-qa-requirements-fqhc",
  "hrsa-osv-qi-qa-documents",
] as const;
export const READINESS_CONTACT_TOPIC = "Readiness assessment started";
export const leadSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((s) => s.toLowerCase()),
    firstName: z.string().trim().min(1).max(80).optional(),
    healthCenter: z.string().trim().max(120).optional(),
    source: z.enum(["readiness", ...HRSA_GUIDES]),
    website: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.source === "readiness" && !data.firstName)
      ctx.addIssue({
        code: "custom",
        path: ["firstName"],
        message: "First name required",
      });
  });

export function contactPayload(input: z.infer<typeof leadSchema>) {
  const data = leadSchema.parse(input);
  return {
    name: data.firstName || "HRSA guide reader",
    email: data.email,
    organization_name: data.healthCenter || null,
    topic:
      data.source === "readiness"
        ? READINESS_CONTACT_TOPIC
        : `HRSA checklist: ${data.source}`,
    message:
      data.source === "readiness"
        ? "Requested a readiness scorecard. Assessment not yet completed."
        : `Requested the QI/QA preparation checklist from /resources/${data.source}.`,
  };
}

// Operational preparation checklist, condensed from the published guides.
// Not a new regulatory interpretation or an HRSA-issued form.
export const HRSA_CHECKLIST = [
  "QI/QA program policies and operating procedures",
  "Job descriptions for the individuals overseeing QI/QA",
  "Patient satisfaction results and supporting QI/QA systems",
  "QI/QA assessment schedule or calendar",
  "Two QI/QA assessments from the past 12 months and resulting reports",
  "Plan for the reviewer sample of 5 to 10 patient records, kept in your secure systems",
  "Patient information confidentiality, privacy and security procedures",
  "Reports shared with key management and the governing board, plus a decision example",
] as const;
