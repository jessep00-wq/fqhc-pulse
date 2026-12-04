import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tanstackEntrypoints = [
  "src/lib/ai/specialists.functions.ts",
  "src/lib/ai/evidenceAudit.functions.ts",
  "src/lib/ai/actionCopilot.functions.ts",
  "src/lib/ai/executiveSummary.functions.ts",
  "src/lib/ai/measureSignals.functions.ts",
];
const edgeEntrypoints = [
  "supabase/functions/ai-root-cause/index.ts",
  "supabase/functions/draft-qi-report/index.ts",
];

describe("every tenant model entrypoint reserves usage before provider invocation", () => {
  for (const path of [...tanstackEntrypoints, ...edgeEntrypoints]) {
    it(path, () => {
      const source = readFileSync(path, "utf8");
      const reservation = source.indexOf("await reserveAiRun(");
      const provider = source.indexOf("callModelJson(");
      const fetch = source.indexOf('fetch("https://ai.gateway.lovable.dev/');
      const invocation = provider >= 0 ? provider : fetch;
      expect(reservation, "durable reservation is present").toBeGreaterThanOrEqual(0);
      expect(invocation, "provider invocation is present").toBeGreaterThan(reservation);
    });
  }

  it("keeps founder-only Marketing model generation outside tenant authorization changes", () => {
    const source = readFileSync("src/lib/marketing/linkedinAgent.server.ts", "utf8");
    expect(source).toContain("callModelJson");
    expect(source).not.toContain("reserveAiRun");
  });
});
