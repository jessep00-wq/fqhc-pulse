import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SOURCE_LABEL, groupInbound, toCsv, todayIso, type InboundGroup, type InboundSource } from "@/lib/sales/salesModel";
import { downloadCsv, fieldClass, useInbound, useSalesWrite } from "./data";

export function Inbound() {
  const { data, isLoading, error } = useInbound();
  const [q, setQ] = useState("");
  const [src, setSrc] = useState("all");
  const groups = useMemo(() => groupInbound(data?.records ?? []), [data]);
  const linked = useMemo(() => new Map((data?.links ?? []).map((l) => [`${l.source_table}:${l.source_id}`, l.prospect_id])), [data]);
  const list = groups.filter((g) => src === "all" || g.records.some((r) => r.source === src))
    .filter((g) => !q || `${g.email ?? ""} ${g.name ?? ""} ${g.organization ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  const promote = useSalesWrite(async (g: InboundGroup) => {
    const { data: u } = await supabase.auth.getUser();
    const state = g.records.find((r) => r.state)?.state ?? null;
    const { data: p, error } = await supabase.from("sales_prospects").insert({ name: g.organization || g.name || g.email || "Inbound lead", state, stage: "engaged", next_action: "Reply to inbound lead", source_url: null, source_date: g.firstSeen.slice(0, 10), research_notes: `Inbound via ${[...new Set(g.records.map((r) => SOURCE_LABEL[r.source]))].join(", ")}`, opted_out_at: g.optedOut ? new Date().toISOString() : null, created_by: u.user?.id ?? null }).select("id").single();
    if (error || !p) return { error: error ?? { message: "Could not create prospect" } };
    if (g.name || g.email) await supabase.from("sales_contacts").insert({ prospect_id: p.id, full_name: g.name || g.email!, email: g.email, notes: "Provided by the lead through a MeasureWise form", opted_out_at: g.optedOut ? new Date().toISOString() : null });
    return supabase.from("sales_lead_links").insert(g.records.map((r) => ({ source_table: r.source, source_id: r.sourceId, prospect_id: p.id })));
  }, "Added to pipeline. Original records were left unchanged.");

  const exportCsv = () => downloadCsv(`inbound-leads-${todayIso()}.csv`, toCsv(list.flatMap((g) => g.records.map((r) => ({ group: g.email ?? g.key, source: SOURCE_LABEL[r.source], name: r.name, email: r.email, organization: r.organization, role: r.role, state: r.state, sites: r.sites, detail: r.detail, created_at: r.createdAt, opted_out: r.optedOut ? "yes" : "" })))));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input aria-label="Search inbound" placeholder="Search email, name, health center" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Source filter" className={`${fieldClass} md:w-48`} value={src} onChange={(e) => setSrc(e.target.value)}>
          <option value="all">All sources</option>{(Object.keys(SOURCE_LABEL) as InboundSource[]).map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
        <Button variant="outline" onClick={exportCsv} disabled={!list.length}><Download className="mr-2 h-4 w-4" />CSV</Button>
      </div>
      {data?.unavailable?.length ? <p role="alert" className="text-sm text-amber-700">Unavailable right now: {data.unavailable.join(", ")}.</p> : null}
      {error && <p role="alert" className="text-sm text-destructive">Inbound leads are unavailable: {(error as Error).message}</p>}
      <p className="text-xs text-muted-foreground">Leads with the same email are grouped. Each original record stays as it is.</p>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : !list.length ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No inbound leads yet.</CardContent></Card>
      ) : (
        <div className="space-y-2">{list.map((g) => {
          const prospectId = g.records.map((r) => linked.get(`${r.source}:${r.sourceId}`)).find(Boolean);
          return (
            <Card key={g.key}><CardContent className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <div className="truncate font-medium">{g.organization || g.name || g.email || "Unnamed lead"}{g.optedOut && <Badge variant="destructive" className="ml-2">Opted out</Badge>}</div>
                <div className="truncate text-sm text-muted-foreground">{[g.name, g.email].filter(Boolean).join(" · ")}</div>
                <div className="mt-1 flex flex-wrap gap-1">{g.records.map((r) => <Badge key={`${r.source}${r.sourceId}`} variant="outline" title={r.detail ?? ""}>{SOURCE_LABEL[r.source]} · {r.createdAt.slice(0, 10)}</Badge>)}</div>
              </div>
              {prospectId ? <Badge variant="secondary">In pipeline</Badge> : <Button size="sm" variant="outline" disabled={promote.isPending} onClick={() => promote.mutate(g)}>Add to pipeline</Button>}
            </CardContent></Card>
          );
        })}</div>
      )}
    </div>
  );
}
