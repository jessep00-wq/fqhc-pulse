import { createFileRoute } from "@tanstack/react-router";
import StoreProductDetail from "@/pages/store/StoreProductDetail";
import NotFound from "@/pages/NotFound";
import { StoreRouteError } from "@/components/store/StoreRouteError";
import { getStoreShareMetadata } from "@/lib/storeShareMetadata.functions";
import { buildStoreShareHead } from "@/lib/storeShareMetadata";

export const Route = createFileRoute("/store/$slug")({
  loader: ({ params }) =>
    getStoreShareMetadata({ data: { kind: "product", slug: params.slug } }),
  head: ({ loaderData, params }) =>
    buildStoreShareHead("product", params.slug, loaderData),
  component: StoreProductDetail,
  errorComponent: StoreRouteError,
  notFoundComponent: NotFound,
});
