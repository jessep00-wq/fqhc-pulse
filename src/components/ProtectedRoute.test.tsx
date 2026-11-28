import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderRoutes } from "../../tests/router";

let auth = { session: null as unknown, loading: false };
let org = { hasOrg: false, loading: false };

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => auth,
}));
vi.mock("@/contexts/OrgContext", () => ({
  useOrg: () => org,
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ isAdmin: false, loading: false }),
}));

import { ProtectedRoute } from "./ProtectedRoute";

function renderAt(path: string) {
  return renderRoutes(path, {
    "/dashboard": () => (
      <ProtectedRoute>
        <div>DASH</div>
      </ProtectedRoute>
    ),
    "/auth": () => <div>AUTH PAGE</div>,
    "/onboarding": () => <div>ONBOARDING</div>,
    "/": () => <div>HOME</div>,
  });
}

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to /auth (not /)", async () => {
    auth = { session: null, loading: false };
    org = { hasOrg: false, loading: false };
    renderAt("/dashboard");
    await waitFor(() =>
      expect(screen.getByText("AUTH PAGE")).toBeInTheDocument(),
    );
    expect(screen.queryByText("HOME")).not.toBeInTheDocument();
  });

  it("redirects authenticated users without org to /onboarding", async () => {
    auth = { session: { user: { id: "u1" } }, loading: false };
    org = { hasOrg: false, loading: false };
    renderAt("/dashboard");
    await waitFor(() =>
      expect(screen.getByText("ONBOARDING")).toBeInTheDocument(),
    );
  });

  it("renders children when authenticated and org exists", async () => {
    auth = { session: { user: { id: "u1" } }, loading: false };
    org = { hasOrg: true, loading: false };
    renderAt("/dashboard");
    await waitFor(() => expect(screen.getByText("DASH")).toBeInTheDocument());
  });
});
