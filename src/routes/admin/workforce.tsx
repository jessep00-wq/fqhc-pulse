import { createFileRoute, redirect } from "@tanstack/react-router";
import { WorkforceHQ } from "@/components/admin/WorkforceHQ";
import { getWorkforceAccess } from "@/lib/workforce/workforce.functions";

export const Route = createFileRoute("/admin/workforce")({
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
      { title: "Workforce HQ | MeasureWise Admin" },
      {
        name: "description",
        content:
          "Private founder workforce priorities and read-only business evidence.",
      },
      { property: "og:title", content: "MeasureWise Workforce HQ" },
      {
        property: "og:description",
        content:
          "Founder-only operations, source evidence and approval boundaries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: WorkforceHQ,
});
