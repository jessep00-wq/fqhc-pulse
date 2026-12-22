export type StoreShareKind = "product" | "bundle";

export interface StoreShareMetadata {
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  heroImageUrl: string | null;
}

const SITE_URL = "https://measurewise.org";

export function buildStoreShareHead(
  kind: StoreShareKind,
  slug: string,
  item: StoreShareMetadata | null | undefined,
) {
  const label = kind === "bundle" ? "Bundle" : "Template";
  const title = item
    ? `${item.name} | MeasureWise Store`
    : `${label} not found | MeasureWise Store`;
  const description =
    item?.description ??
    `This MeasureWise store ${label.toLowerCase()} is not currently available.`;
  const path = kind === "bundle" ? `/store/bundle/${slug}` : `/store/${slug}`;
  const url = `${SITE_URL}${path}`;
  const image = item?.heroImageUrl?.startsWith("https://")
    ? item.heroImageUrl
    : null;

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
      ...(image
        ? [
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ]
        : []),
      ...(!item ? [{ name: "robots", content: "noindex, follow" }] : []),
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: item
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Product",
              name: item.name,
              description: item.description,
              offers: {
                "@type": "Offer",
                price: (item.priceCents / 100).toFixed(2),
                priceCurrency: item.currency.toUpperCase(),
                availability: "https://schema.org/InStock",
                url,
              },
            }),
          },
        ]
      : [],
  };
}
