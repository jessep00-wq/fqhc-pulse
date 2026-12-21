import { expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import AdminReadinessLeads from "./AdminReadinessLeads";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        limit: async () => ({
          error: null,
          data:
            table === "readiness_submissions"
              ? [
                  {
                    id: "complete",
                    first_name: "Finished",
                    email: "finished@example.org",
                    score: 80,
                    tier: "audit_ready",
                    health_center: null,
                    state: null,
                    source: "readiness_landing",
                    email_sent_at: null,
                    created_at: "2026-12-21T12:00:00Z",
                  },
                ]
              : [
                  {
                    id: "early",
                    name: "Unfinished",
                    email: "early@example.org",
                    organization_name: "Example Center",
                    created_at: "2026-12-21T11:00:00Z",
                  },
                  {
                    id: "old-early",
                    name: "Finished",
                    email: "finished@example.org",
                    organization_name: null,
                    created_at: "2026-12-21T10:00:00Z",
                  },
                ],
        }),
      };
      return query;
    },
  },
}));
it("shows saved unfinished contacts without inventing scores or counting them in the average", async () => {
  render(<AdminReadinessLeads />);
  const unfinished = (await screen.findByText("Unfinished")).closest("tr");
  expect(unfinished).not.toBeNull();
  expect(within(unfinished!).getAllByText("Not completed")).toHaveLength(2);
  expect(
    within(unfinished!).getByText("No report requested"),
  ).toBeInTheDocument();
  expect(screen.getByText("80/100")).toBeInTheDocument();
  expect(screen.getAllByText("Finished")).toHaveLength(1);
});
