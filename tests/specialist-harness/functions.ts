import { fixtureResult } from "./fixtures";
import { screenSpecialistInput } from "../../src/lib/ai/specialists";
export async function runSpecialist({ data }: { data: { specialist: "pdsa_coach" | "hrsa_readiness"; cycleId?: string; problem?: string } }) {
  const scenario = new URLSearchParams(location.search).get("scenario");
  await new Promise((resolve) => setTimeout(resolve, 600));
  if (scenario === "throw") throw new Error("Fixture transport failure");
  if (scenario === "failure") return { ok: false, status: 503, error: "The specialist could not produce a usable draft. Nothing was saved." };
  if (scenario === "readonly") return { ok: false, status: 403, error: "Your role does not permit running this specialist." };
  const screened = screenSpecialistInput(data.problem ?? "");
  if (!screened.ok) return { ok: false, status: 400, error: screened.error };
  return fixtureResult(data.specialist);
}