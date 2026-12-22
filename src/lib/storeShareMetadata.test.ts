import { describe, expect, it } from "vitest";
import {
  buildStoreShareHead,
  type StoreShareMetadata,
} from "./storeShareMetadata";

const product: StoreShareMetadata = {
  slug: "qi-committee-packet-template",
  name: "QI Committee Packet Template",
  description:
    "A ready-to-run QI committee packet your team can use every month.",
  priceCents: 4900,
  currency: "usd",
  heroImageUrl: null,
};

describe("buildStoreShareHead", () => {
  it("uses the item name and summary for its social preview", () => {
    const head = buildStoreShareHead("product", product.slug, product);

    expect(head.meta).toContainEqual({
      title: "QI Committee Packet Template | MeasureWise Store",
    });
    expect(head.meta).toContainEqual({
      property: "og:title",
      content: "QI Committee Packet Template | MeasureWise Store",
    });
    expect(head.meta).toContainEqual({
      property: "og:description",
      content: product.description,
    });
    expect(head.meta).toContainEqual({
      property: "og:url",
      content: "https://measurewise.org/store/qi-committee-packet-template",
    });
    expect(head.links).toEqual([
      {
        rel: "canonical",
        href: "https://measurewise.org/store/qi-committee-packet-template",
      },
    ]);
  });

  it("gives products and bundles distinct, self-referencing preview URLs", () => {
    const productHead = buildStoreShareHead("product", product.slug, product);
    const bundleHead = buildStoreShareHead("bundle", "governance-bundle", {
      ...product,
      slug: "governance-bundle",
      name: "Governance Bundle",
    });

    expect(
      productHead.meta.find(
        (tag) => "property" in tag && tag.property === "og:title",
      ),
    ).not.toEqual(
      bundleHead.meta.find(
        (tag) => "property" in tag && tag.property === "og:title",
      ),
    );
    expect(bundleHead.links).toEqual([
      {
        rel: "canonical",
        href: "https://measurewise.org/store/bundle/governance-bundle",
      },
    ]);
  });

  it("keeps structured pricing and accepts only absolute share images", () => {
    const head = buildStoreShareHead("product", product.slug, {
      ...product,
      heroImageUrl: "/relative-image.png",
    });
    const structuredData = JSON.parse(head.scripts[0]!.children);

    expect(structuredData.offers.price).toBe("49.00");
    expect(structuredData.offers.priceCurrency).toBe("USD");
    expect(
      head.meta.some((tag) => "property" in tag && tag.property === "og:image"),
    ).toBe(false);
  });

  it("marks unavailable items noindex instead of using homepage preview copy", () => {
    const head = buildStoreShareHead("bundle", "missing-bundle", null);

    expect(head.meta).toContainEqual({
      title: "Bundle not found | MeasureWise Store",
    });
    expect(head.meta).toContainEqual({
      name: "robots",
      content: "noindex, follow",
    });
    expect(head.meta).toContainEqual({
      property: "og:url",
      content: "https://measurewise.org/store/bundle/missing-bundle",
    });
    expect(head.scripts).toEqual([]);
  });
});
