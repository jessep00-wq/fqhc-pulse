import { expect, it } from "vitest";
import { isPrivateGovernancePath } from "./privateDocumentPath";
it("blocks raw, filesystem and encoded access to private draft source", () => {
  for (const path of [
    "/docs/business-governance/msa-order-form.md",
    "/@fs/dev-server/docs/business-governance/terms-redline.md?raw",
    "/docs%2fbusiness-governance%2fprivacy-draft.md",
    "/docs%252fbusiness-governance%252fprivacy-draft.md",
    "/src/lib/governance/governance.server.ts?raw",
    "/docs\\business-governance\\msa-order-form.md",
  ])
    expect(isPrivateGovernancePath(path)).toBe(true);
});
it("keeps actual authenticated review and unrelated customer paths available", () => {
  for (const path of [
    "/admin/governance",
    "/_serverFn/abc",
    "/pricing",
    "/terms",
    "/src/lib/governance/governance.functions.ts",
  ])
    expect(isPrivateGovernancePath(path)).toBe(false);
});
