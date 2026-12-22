import { createFileRoute } from "@tanstack/react-router";
import StoreSuccess from "@/pages/store/StoreSuccess";

export const Route = createFileRoute("/store/success")({
  head: () => ({
    meta: [
      { title: "Thanks for your purchase | MeasureWise" },
      {
        name: "description",
        content: "Your MeasureWise templates are ready to download.",
      },
      {
        property: "og:title",
        content: "Thanks for your purchase | MeasureWise",
      },
      {
        property: "og:description",
        content: "Your MeasureWise templates are ready to download.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://measurewise.org/store/success" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [
      { rel: "canonical", href: "https://measurewise.org/store/success" },
    ],
  }),
  component: StoreSuccess,
});
