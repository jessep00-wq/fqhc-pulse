import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { attachSupabaseAuth } from "./integrations/supabase/auth-attacher";
import { renderErrorPage } from "./lib/error-page";
import { sharedLinkRedirectResponse } from "./lib/sharedLinkRedirects";

const sharedLinkMiddleware = createMiddleware().server(({ next, request }) => {
  return sharedLinkRedirectResponse(request) ?? next();
});

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  // Platform callbacks under /lovable/* authenticate themselves (signed webhooks).
  if (new URL(request.url).pathname.startsWith("/lovable/")) {
    return next();
  }
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [sharedLinkMiddleware, errorMiddleware, csrfMiddleware],
  // Attaches the signed-in user's bearer token to every server-function call so
  // `requireSupabaseAuth` can verify the caller server-side.
  functionMiddleware: [attachSupabaseAuth],
}));
