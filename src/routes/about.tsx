import { createFileRoute } from "@tanstack/react-router";
import About, { personJsonLd } from "@/pages/About";

const TITLE = "About Jessica Smith, BSN | FQHC Quality Leader | MeasureWise";
const DESCRIPTION = "Jessica R. Smith, BSN, built MeasureWise after 14 years in healthcare to help FQHC quality teams connect daily improvement work to UDS, HRSA, and PDSA records.";

export const Route = createFileRoute("/about")({
  component: About,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:site_name", content: "MeasureWise" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://measurewise.org/about" },
      { property: "og:image", content: "https://measurewise.org/og-image.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://measurewise.org/og-image.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://measurewise.org/about" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(personJsonLd) }],
  }),
});
