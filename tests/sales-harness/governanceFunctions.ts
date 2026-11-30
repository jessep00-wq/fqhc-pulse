import type {
  GovernanceId,
  GovernanceEntry,
} from "../../src/lib/governance/governanceModel";
async function call(path: string, data: unknown) {
  const response = await fetch(`http://localhost:8092/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-fixture-role": localStorage.getItem("fixture_role") ?? "anon",
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
export const getGovernanceRegister = () =>
  call("governance-register", {}) as Promise<GovernanceEntry[]>;
export const getGovernanceDocument = ({
  data,
}: {
  data: { id: GovernanceId };
}) =>
  call("governance-document", data) as Promise<{
    id: GovernanceId;
    title: string;
    text: string;
    reviewedAt: string;
  }>;
