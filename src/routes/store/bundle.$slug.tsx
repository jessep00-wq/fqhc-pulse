import { createFileRoute } from "@tanstack/react-router";
import StoreBundleDetail from "@/pages/store/StoreBundleDetail";
import NotFound from "@/pages/NotFound";
import { StoreRouteError } from "@/components/store/StoreRouteError";
import { getStoreShareMetadata } from "@/lib/storeShareMetadata.functions";
import { buildStoreShareHead } from "@/lib/storeShareMetadata";

export const Route = createFileRoute("/store/bundle/$slug")({
  loader: ({ params }) =>
    getStoreShareMetadata({ data: { kind: "bundle", slug: params.slug } }),
  head: ({ loaderData, params }) =>
    buildStoreShareHead("bundle", params.slug, loaderData),
  component: StoreBundleDetail,
  errorComponent: StoreRouteError,
  notFoundComponent: NotFound,
});
