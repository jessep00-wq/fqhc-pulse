import { describe, expect, it } from "vitest";
import { getSharedLinkRedirect, sharedLinkRedirectResponse } from "./sharedLinkRedirects";

describe("broken shared links", () => {
  it("repairs the exact LinkedIn readiness link and retains all three UTM values", () => {
    expect(getSharedLinkRedirect("/readinessutm_source=linkedin&utm_medium=social&utm_campaign=readiness"))
      .toBe("/readiness?utm_source=linkedin&utm_medium=social&utm_campaign=readiness");
  });

  it("repairs any readinessutm_ path and keeps existing query values", () => {
    expect(getSharedLinkRedirect("/readinessutm_campaign=quality%20check&utm_source=linkedin", "?utm_medium=social&ref=post"))
      .toBe("/readiness?utm_campaign=quality+check&utm_source=linkedin&utm_medium=social&ref=post");
  });

  it("sends the exact old hypertension post to the closest existing guide", () => {
    expect(getSharedLinkRedirect("/blog/why-your-hypertension-measure-keeps-lying-to-you"))
      .toBe("/resources/uds-hypertension-denominator");
  });

  it("sends the exact old newsletter to the guides", () => {
    expect(getSharedLinkRedirect("/newsletter/55d3620f-21aa-4e33-b5cd-d03a72bfb5fb"))
      .toBe("/resources");
  });

  it.each(["/blog", "/blog/", "/blog/unknown", "/blog/unknown/nested", "/newsletter", "/newsletter/", "/newsletter/unknown/nested"])
    ("recovers the legacy path %s without a clear topic", (path) => {
      expect(getSharedLinkRedirect(path, "?utm_source=linkedin")).toBe("/resources?utm_source=linkedin");
    });

  it.each(["/", "/readiness", "/readiness/utm_source=linkedin", "/readinessother", "/resources", "/blogger", "/newsletters", "/admin/blog", "/api/public/trial-nurture", "/store"])
    ("leaves the unrelated path %s unchanged", (path) => {
      expect(getSharedLinkRedirect(path)).toBeNull();
    });

  it.each(["GET", "HEAD"])("returns a real 301 for %s before rendering", (method) => {
    const response = sharedLinkRedirectResponse(new Request("https://measurewise.org/blog", { method }));
    expect(response?.status).toBe(301);
    expect(response?.headers.get("Location")).toBe("/resources");
  });

  it("does not redirect writes or unrelated requests", () => {
    expect(sharedLinkRedirectResponse(new Request("https://measurewise.org/newsletter", { method: "POST" }))).toBeNull();
    expect(sharedLinkRedirectResponse(new Request("https://measurewise.org/resources"))).toBeNull();
  });
});