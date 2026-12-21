import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { contactPayload, leadSchema } from "./leadCapture";
import { READINESS_QUESTIONS } from "./questions";
import { scoreSubmission } from "./scoring";

// Public, insert-only forms. Never return or edit a visitor's existing records.
export const capturePublicLead = createServerFn({ method: "POST" })
  .inputValidator((input) => leadSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } =
      await import("@/integrations/supabase/client.server");
    const payload = contactPayload(data);
    const { count, error: lookupError } = await db
      .from("contact_submissions")
      .select("id", { count: "exact", head: true })
      .eq("email", payload.email)
      .eq("topic", payload.topic)
      .gte("created_at", new Date(Date.now() - 86400000).toISOString());
    if (lookupError)
      throw new Error("Unable to save contact. Please try again.");
    if (!count) {
      const { error } = await db.from("contact_submissions").insert(payload);
      if (error) throw new Error("Unable to save contact. Please try again.");
    }
    return { saved: true };
  });

const completedSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((s) => s.toLowerCase()),
    firstName: z.string().trim().min(1).max(80),
    healthCenter: z.string().trim().max(120),
    state: z.string().trim().max(4),
    answers: z.record(z.enum(["yes", "partial", "no"])),
  })
  .superRefine((data, ctx) => {
    if (
      READINESS_QUESTIONS.some((q) => !data.answers[q.id]) ||
      Object.keys(data.answers).length !== READINESS_QUESTIONS.length
    )
      ctx.addIssue({
        code: "custom",
        path: ["answers"],
        message: "Answer all questions before requesting a score.",
      });
  });

export const completeReadiness = createServerFn({ method: "POST" })
  .inputValidator((input) => completedSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } =
      await import("@/integrations/supabase/client.server");
    const result = scoreSubmission(READINESS_QUESTIONS, data.answers);
    const { count, error: lookupError } = await db
      .from("readiness_submissions")
      .select("id", { count: "exact", head: true })
      .eq("email", data.email)
      .gte("created_at", new Date(Date.now() - 86400000).toISOString());
    if (lookupError || (count ?? 0) >= 5)
      throw new Error(
        "Unable to save another score right now. Please try again later.",
      );
    // The visitor may submit only a new score, never an arbitrary record update.
    const { data: row, error } = await db
      .from("readiness_submissions")
      .insert({
        email: data.email,
        first_name: data.firstName,
        health_center: data.healthCenter || null,
        state: data.state || null,
        answers: JSON.parse(
          JSON.stringify({
            ...data.answers,
            __gaps: result.gaps,
            __breakdown: result.breakdown,
          }),
        ),
        score: result.total,
        tier: result.tier,
        source: "readiness_landing",
      })
      .select("id")
      .single();
    if (error || !row)
      throw new Error("Unable to save score. Please try again.");
    return { id: row.id, result };
  });
