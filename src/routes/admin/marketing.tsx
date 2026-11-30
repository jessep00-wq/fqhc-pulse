import { createFileRoute, redirect } from "@tanstack/react-router";
import AdminMarketing from "@/pages/admin/AdminMarketing";
import { getWorkforceAccess } from "@/lib/workforce/workforce.functions";

export const Route = createFileRoute("/admin/marketing")({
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
      { title: "LinkedIn approval queue | MeasureWise Admin" },
      {
        name: "description",
        content:
          "Private founder LinkedIn draft revisions, approval and publication reconciliation.",
      },
      { property: "og:title", content: "MeasureWise LinkedIn approval queue" },
      {
        property: "og:description",
        content: "Founder-reviewed drafts and verified publication receipts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminMarketing,
});
