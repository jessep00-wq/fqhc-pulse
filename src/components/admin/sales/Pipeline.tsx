import { useMemo, useState } from "react";
import { Download, ExternalLink, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  HRSA_DIRECTORY_URL,
  OPEN_STAGES,
  STAGES,
  SOUTHEAST_STATES,
  icpScore,
  isOverdue,
  toCsv,
  todayIso,
} from "@/lib/sales/salesModel";
import {
  useSalesClient,
  downloadCsv,
  fieldClass,
  stageLabel,
  useContacts,
  useProspects,
  useSalesWrite,
  usd,
  type Prospect,
} from "./data";
import { ProspectSheet } from "./ProspectSheet";

export function Pipeline({ kind }: { kind: "prospect" | "partner" }) {
  const { data: prospects = [], isLoading, error } = useProspects();
  const { data: contacts = [] } = useContacts();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("open");
  const [region, setRegion] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const today = todayIso();

  const list = useMemo(
    () =>
      prospects
        .filter((p) => p.kind === kind)
        .filter(
          (p) =>
            stage === "all" ||
            (stage === "open"
              ? OPEN_STAGES.includes(p.stage as never)
              : p.stage === stage),
        )
        .filter(
          (p) =>
            region === "all" ||
            (region === "southeast"
              ? SOUTHEAST_STATES.includes((p.state ?? "").toUpperCase())
              : region === "sites"
                ? (p.site_count ?? 0) >= 2 && (p.site_count ?? 0) <= 5
                : true),
        )
        .filter(
          (p) =>
            !q ||
            `${p.name} ${p.state ?? ""} ${p.city ?? ""} ${p.next_action ?? ""}`
              .toLowerCase()
              .includes(q.toLowerCase()),
        ),
    [prospects, kind, stage, region, q],
  );

  const scoreFor = (p: Prospect) =>
    icpScore({
      state: p.state,
      siteCount: p.site_count,
      isFqhc: p.is_fqhc,
      hasVerifiedDecisionMaker:
        contacts.some(
          (c) =>
            c.prospect_id === p.id &&
            c.is_decision_maker &&
            !!c.verified_source_url,
        ) || null,
    });

  const exportCsv = () =>
    downloadCsv(
      `measurewise-${kind}s-${today}.csv`,
      toCsv(
        list.map((p) => ({
          name: p.name,
          partner_type: p.partner_type,
          state: p.state,
          city: p.city,
          sites: p.site_count,
          fqhc: p.is_fqhc,
          stage: p.stage,
          icp_score: scoreFor(p).score,
          next_action: p.next_action,
          due: p.next_action_due,
          estimated_value_usd:
            p.estimated_value_cents != null
              ? p.estimated_value_cents / 100
              : "",
          source_url: p.source_url,
          source_date: p.source_date,
          opted_out: p.opted_out_at ? "yes" : "",
        })),
      ),
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-end">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search"
            placeholder="Search name, state, next action"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Stage filter"
          className={`${fieldClass} md:w-44`}
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="open">Open stages</option>
          <option value="all">All stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {stageLabel(s)}
            </option>
          ))}
        </select>
        {kind === "prospect" && (
          <select
            aria-label="Fit filter"
            className={`${fieldClass} md:w-44`}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="all">Any location</option>
            <option value="southeast">Southeast only</option>
            <option value="sites">2 to 5 sites</option>
          </select>
        )}
        <Button variant="outline" onClick={exportCsv} disabled={!list.length}>
          <Download className="mr-2 h-4 w-4" />
          CSV
        </Button>
        <Button onClick={() => setAdding(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add {kind === "partner" ? "partner" : "prospect"}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          Could not load records: {(error as Error).message}
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !list.length ? (
        <Card>
          <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
            <p>
              No {kind === "partner" ? "partners" : "prospects"} match these
              filters yet.
            </p>
            {kind === "prospect" && (
              <p>
                Research health centers in the{" "}
                <a
                  className="text-primary underline"
                  href={HRSA_DIRECTORY_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  HRSA Find a Health Center directory{" "}
                  <ExternalLink className="inline h-3 w-3" />
                </a>
                , then add them here or import a CSV in Setup.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Stage</th>
                <th className="p-2">{kind === "partner" ? "Type" : "Fit"}</th>
                <th className="p-2">Next action</th>
                <th className="p-2">Due</th>
                <th className="p-2 text-right">Est. value</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const s = scoreFor(p);
                return (
                  <tr key={p.id} className="border-t hover:bg-muted/30">
                    <td className="p-2">
                      <Button
                        variant="link"
                        className="h-auto whitespace-normal p-0 text-left font-medium"
                        onClick={() => setOpenId(p.id)}
                      >
                        {p.name}
                      </Button>
                      <div className="text-xs text-muted-foreground">
                        {[p.city, p.state].filter(Boolean).join(", ") ||
                          "Location unknown"}
                        {p.site_count != null ? ` · ${p.site_count} sites` : ""}
                        {p.opted_out_at ? " · Opted out" : ""}
                      </div>
                    </td>
                    <td className="p-2">
                      <Badge variant="secondary">{stageLabel(p.stage)}</Badge>
                    </td>
                    <td className="p-2">
                      {kind === "partner" ? (
                        (p.partner_type ?? "").toUpperCase()
                      ) : (
                        <span
                          title={
                            s.unknowns.length
                              ? `Unknown: ${s.unknowns.join(", ")}`
                              : "All facts known"
                          }
                        >
                          {s.score}/100
                          {s.unknowns.length ? (
                            <span className="text-xs text-muted-foreground">
                              {" "}
                              ({s.unknowns.length} unknown)
                            </span>
                          ) : null}
                        </span>
                      )}
                    </td>
                    <td className="max-w-[16rem] truncate p-2">
                      {p.next_action || (
                        <span className="text-muted-foreground">None set</span>
                      )}
                    </td>
                    <td
                      className={`p-2 ${isOverdue(p.next_action_due, today) ? "font-semibold text-destructive" : ""}`}
                    >
                      {p.next_action_due ?? ""}
                    </td>
                    <td className="p-2 text-right">
                      {p.estimated_value_cents != null
                        ? usd(p.estimated_value_cents / 100)
                        : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AddProspectDialog kind={kind} open={adding} onOpenChange={setAdding} />
      <ProspectSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function AddProspectDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: "prospect" | "partner";
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const supabase = useSalesClient();
  const [f, setF] = useState({
    name: "",
    state: "",
    city: "",
    site_count: "",
    partner_type: "pca",
    source_url: "",
    source_date: "",
    research_notes: "",
  });
  const save = useSalesWrite(async () => {
    const { data: u } = await supabase.auth.getUser();
    return supabase.from("sales_prospects").insert({
      kind,
      name: f.name.trim(),
      state: f.state.trim().toUpperCase() || null,
      city: f.city.trim() || null,
      site_count: f.site_count ? Number(f.site_count) : null,
      partner_type: kind === "partner" ? f.partner_type : null,
      source_url: f.source_url.trim() || null,
      source_date: f.source_date || null,
      research_notes: f.research_notes.trim() || null,
      created_by: u.user?.id ?? null,
    });
  }, "Saved");
  const set =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Add {kind === "partner" ? "partner" : "prospect"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!f.name.trim()) return;
            save.mutate(undefined, {
              onSuccess: () => {
                onOpenChange(false);
                setF({
                  ...f,
                  name: "",
                  city: "",
                  site_count: "",
                  source_url: "",
                  research_notes: "",
                });
              },
            });
          }}
        >
          <div className="sm:col-span-2">
            <Label htmlFor="np-name">Name</Label>
            <Input
              id="np-name"
              required
              value={f.name}
              onChange={set("name")}
            />
          </div>
          {kind === "partner" && (
            <div>
              <Label htmlFor="np-type">Partner type</Label>
              <select
                id="np-type"
                className={fieldClass}
                value={f.partner_type}
                onChange={set("partner_type")}
              >
                <option value="pca">PCA</option>
                <option value="hccn">HCCN</option>
                <option value="consultant">Consultant</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}
          <div>
            <Label htmlFor="np-state">State (2 letters)</Label>
            <Input
              id="np-state"
              maxLength={2}
              value={f.state}
              onChange={set("state")}
            />
          </div>
          <div>
            <Label htmlFor="np-city">City</Label>
            <Input id="np-city" value={f.city} onChange={set("city")} />
          </div>
          {kind === "prospect" && (
            <div>
              <Label htmlFor="np-sites">Number of sites</Label>
              <Input
                id="np-sites"
                type="number"
                min={0}
                value={f.site_count}
                onChange={set("site_count")}
              />
            </div>
          )}
          <div>
            <Label htmlFor="np-src">Source link</Label>
            <Input
              id="np-src"
              type="url"
              value={f.source_url}
              onChange={set("source_url")}
            />
          </div>
          <div>
            <Label htmlFor="np-date">Source date</Label>
            <Input
              id="np-date"
              type="date"
              value={f.source_date}
              onChange={set("source_date")}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="np-notes">Research notes</Label>
            <textarea
              id="np-notes"
              className={`${fieldClass} h-20 py-2`}
              value={f.research_notes}
              onChange={set("research_notes")}
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={save.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
