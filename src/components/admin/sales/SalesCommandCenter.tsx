import { Navigate } from "@/lib/router-compat";
import { useUserRole } from "@/hooks/useUserRole";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Today } from "./Today";
import { Inbound } from "./Inbound";
import { Pipeline } from "./Pipeline";
import { Outreach } from "./Outreach";
import { Onboarding, Revenue } from "./Accounts";
import { Setup } from "./Setup";
import { useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

export const SALES_TABS = [
  "today",
  "inbound",
  "pipeline",
  "outreach",
  "partners",
  "onboarding",
  "revenue",
  "setup",
] as const;
const LABEL: Record<string, string> = {
  today: "Today",
  inbound: "Inbound",
  pipeline: "Pipeline",
  outreach: "Outreach",
  partners: "Partners",
  onboarding: "Onboarding",
  revenue: "Revenue",
  setup: "Setup",
};

export function SalesCommandCenter({
  tab,
  onTab,
}: {
  tab: string;
  onTab: (t: string) => void;
}) {
  const { isFounderAdmin, loading } = useUserRole();
  const qc = useQueryClient();
  const state = useSyncExternalStore(
    (callback) => qc.getQueryCache().subscribe(callback),
    () => {
      const queries = qc
        .getQueryCache()
        .getAll()
        .filter((q) => q.queryKey[0] === "sales" && q.getObserversCount() > 0);
      return queries.some((q) => {
        const data = q.state.data as
          { available?: boolean; unavailable?: string[] } | undefined;
        return (
          q.state.status === "error" ||
          data?.available === false ||
          !!data?.unavailable?.length
        );
      })
        ? "error"
        : queries.some((q) => q.state.status === "pending")
          ? "loading"
          : "ready";
    },
    () => "loading",
  );
  if (loading) return null;
  if (!isFounderAdmin) return <Navigate to="/admin" replace />;
  const current = (SALES_TABS as readonly string[]).includes(tab)
    ? tab
    : "today";
  return (
    <div className="space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Sales Command Center</h1>
        <p className="text-sm text-muted-foreground">
          Private to founder admins. Real records only. Outreach is sent only
          when you confirm it.
        </p>
      </div>
      <Tabs value={current} onValueChange={onTab}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          {SALES_TABS.map((t) => (
            <TabsTrigger key={t} value={t}>
              {LABEL[t]}
            </TabsTrigger>
          ))}
        </TabsList>
        {state === "loading" && (
          <p role="status" className="py-4 text-sm text-muted-foreground">
            Loading sales records…
          </p>
        )}
        {state === "error" && (
          <div role="alert" className="space-y-2 py-4 text-sm text-destructive">
            <p>
              Sales records could not be loaded. No empty counts are shown as
              results.
            </p>
            <Button
              variant="outline"
              onClick={() =>
                qc.refetchQueries({ queryKey: ["sales"], type: "active" })
              }
            >
              Retry sales records
            </Button>
          </div>
        )}
        <div hidden={state !== "ready"}>
          <TabsContent value="today">
            <Today go={onTab} />
          </TabsContent>
          <TabsContent value="inbound">
            <Inbound />
          </TabsContent>
          <TabsContent value="pipeline">
            <Pipeline kind="prospect" />
          </TabsContent>
          <TabsContent value="outreach">
            <Outreach />
          </TabsContent>
          <TabsContent value="partners">
            <Pipeline kind="partner" />
          </TabsContent>
          <TabsContent value="onboarding">
            <Onboarding />
          </TabsContent>
          <TabsContent value="revenue">
            <Revenue />
          </TabsContent>
          <TabsContent value="setup">
            <Setup />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
