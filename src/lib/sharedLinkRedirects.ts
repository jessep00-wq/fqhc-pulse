// Keep legacy shared-link recovery independent of auth and resource fetching.
export function getSharedLinkRedirect(pathname: string, search = ""): string | null {
  let destination: string;
  let query = search;

  if (pathname.startsWith("/readinessutm_")) {
    destination = "/readiness";
    const params = new URLSearchParams(pathname.slice("/readiness".length));
    new URLSearchParams(search).forEach((value, key) => params.append(key, value));
    query = `?${params.toString()}`;
  } else if (pathname === "/blog" || pathname.startsWith("/blog/")) {
    destination = pathname.replace(/\/+$/, "") === "/blog/why-your-hypertension-measure-keeps-lying-to-you"
      ? "/resources/uds-hypertension-denominator"
      : "/resources";
  } else if (pathname === "/newsletter" || pathname.startsWith("/newsletter/")) {
    destination = "/resources";
  } else {
    return null;
  }

  return `${destination}${query}`;
}

export function sharedLinkRedirectResponse(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const destination = getSharedLinkRedirect(url.pathname, url.search);
  return destination === null ? null : new Response(null, {
    status: 301,
    headers: { Location: destination },
  });
}