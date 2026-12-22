import { createFileRoute } from "@tanstack/react-router";
import ManualThankYou from "@/pages/ManualThankYou";

export const Route = createFileRoute("/manual/thank-you")({
  head: () => ({
    meta: [
      { title: "Your manual is ready | MeasureWise" },
      {
        name: "description",
        content:
          "Access your purchased MeasureWise manual and its download instructions.",
      },
      { property: "og:title", content: "Your manual is ready | MeasureWise" },
      {
        property: "og:description",
        content:
          "Access your purchased MeasureWise manual and its download instructions.",
      },
      { property: "og:type", content: "website" },
      {
        property: "og:url",
        content: "https://measurewise.org/manual/thank-you",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ManualThankYou,
});
