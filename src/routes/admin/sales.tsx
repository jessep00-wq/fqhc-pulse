import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SalesCommandCenter } from "@/components/admin/sales/SalesCommandCenter";

export const Route = createFileRoute("/admin/sales")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search["tab"] === "string" ? search["tab"] : "today",
  }),
  head: () => ({
    meta: [
      { title: "Sales Command Center | MeasureWise Admin" },
      {
        name: "description",
        content:
          "Private MeasureWise sales pipeline, outreach review, onboarding and verified revenue.",
      },
      { property: "og:title", content: "MeasureWise Sales Command Center" },
      {
        property: "og:description",
        content: "Founder-only sales operations and outreach review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SalesPage,
});

function SalesPage() {
  const { tab } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/sales" });
  return (
    <SalesCommandCenter
      tab={tab}
      onTab={(t) => navigate({ to: ".", search: { tab: t } })}
    />
  );
}
