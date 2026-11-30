import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { SalesCommandCenter } from "../../src/components/admin/sales/SalesCommandCenter";
import { Button } from "../../src/components/ui/button";
import { Toaster } from "../../src/components/ui/sonner";
import "../../src/styles.css";
import { WorkforceHQ } from "../../src/components/admin/WorkforceHQ";
import { GovernanceRegister } from "../../src/components/admin/GovernanceRegister";
import { MarketingFixture } from "./MarketingFixture";
const qc = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});
export function App() {
  const [role, setRole] = useState("anon");
  const [tab, setTab] = useState("today");
  const workforce = window.location.pathname === "/workforce";
  const governance = window.location.pathname === "/governance";
  const marketing = window.location.pathname === "/marketing";
  const login = (role: string) => {
    localStorage.setItem("fixture_role", role);
    setRole(role);
  };
  return (
    <QueryClientProvider client={qc}>
      <main>
        {role === "anon" ? (
          <div className="p-6">
            <h1>Isolated Sales test workspace</h1>
            <Button onClick={() => login("founder")}>
              Sign in as isolated founder
            </Button>
          </div>
        ) : marketing ? (
          <MarketingFixture />
        ) : governance ? (
          <GovernanceRegister />
        ) : workforce ? (
          <WorkforceHQ />
        ) : (
          <SalesCommandCenter tab={tab} onTab={setTab} />
        )}
        <Toaster />
      </main>
    </QueryClientProvider>
  );
}
const root = createRootRoute({ component: Outlet });
const index = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: App,
});
const router = createRouter({
  routeTree: root.addChildren([index]),
  history: createMemoryHistory({ initialEntries: ["/"] }),
});
const element = document.getElementById("root");
if (element) createRoot(element).render(<RouterProvider router={router} />);
