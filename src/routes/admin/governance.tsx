import { createFileRoute, redirect } from "@tanstack/react-router";
import { getWorkforceAccess } from "@/lib/workforce/workforce.functions";
import { GovernanceRegister } from "@/components/admin/GovernanceRegister";
export const Route = createFileRoute("/admin/governance")({
  ssr: false,
  beforeLoad: async () => {
    try {
      await getWorkforceAccess();
    } catch {
      throw redirect({ to: "/auth" });
    }
  },
  head: () => ({
    meta: [
      { title: "Private business governance | MeasureWise Admin" },
      {
        name: "description",
        content:
          "Founder-only legal, security and business governance drafts and review evidence.",
      },
      { property: "og:title", content: "MeasureWise private governance" },
      {
        property: "og:description",
        content:
          "Private founder review register. Not public policies or executed agreements.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: GovernanceRegister,
});
