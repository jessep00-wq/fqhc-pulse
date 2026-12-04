import { ORG, OTHER } from "./fixtures";
export const supabase = { from: (table: string) => {
  if (table !== "feature_flags") throw new Error("Unexpected fixture read");
  return { select: async () => ({ data: new URLSearchParams(location.search).get("gate") === "off" ? [] : [{ flag_key: "ai_specialists_pilot", organization_id: ORG, enabled: true }], error: null }) };
} };