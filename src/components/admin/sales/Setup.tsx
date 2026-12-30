import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  HRSA_DATA_URL,
  HRSA_DIRECTORY_URL,
  LAUNCH_CHECKLIST,
  annualDiscountPct,
  parseCsv,
  type SalesSettings,
} from "@/lib/sales/salesModel";
import {
  useSalesClient,
  fieldClass,
  useDrafts,
  useProspects,
  useSalesWrite,
  useSettings,
  useStageHistory,
  useSuppressions,
} from "./data";

export function Setup() {
  const supabase = useSalesClient();
  const { data: settings } = useSettings();
  const [s, setS] = useState<SalesSettings | null>(null);
  useEffect(() => {
    if (settings) setS(settings);
  }, [settings]);
  const save = useSalesWrite(
    async (v: SalesSettings) =>
      supabase.from("sales_settings").upsert({
        key: "main",
        value: v as never,
        updated_at: new Date().toISOString(),
      }),
    "Saved",
  );
  if (!s) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const num =
    (path: (x: SalesSettings, n: number) => void) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const c = structuredClone(s);
      path(c, Number(e.target.value) || 0);
      setS(c);
    };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Launch checklist</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {LAUNCH_CHECKLIST.map((item) => (
            <label key={item} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={!!s.checklist[item]}
                onChange={(e) => {
                  const c = {
                    ...s,
                    checklist: { ...s.checklist, [item]: e.target.checked },
                  };
                  setS(c);
                  save.mutate(c);
                }}
              />
              {item}
            </label>
          ))}
        </CardContent>
      </Card>

      <WeeklyProgress s={s} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing assumptions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(["solo", "multi", "network"] as const).map((p) => (
            <div key={p} className="grid grid-cols-3 items-end gap-2">
              <div>
                <Label htmlFor={`pm-${p}`}>
                  {p === "solo"
                    ? "Solo"
                    : p === "multi"
                      ? "Multi-Site"
                      : "Network"}{" "}
                  $/mo
                </Label>
                <Input
                  id={`pm-${p}`}
                  type="number"
                  value={s.prices[p]}
                  onChange={num((x, n) => {
                    x.prices[p] = n;
                  })}
                />
              </div>
              <div>
                <Label htmlFor={`pa-${p}`}>Annual total $</Label>
                <Input
                  id={`pa-${p}`}
                  type="number"
                  value={s.annualTotals[p]}
                  onChange={num((x, n) => {
                    x.annualTotals[p] = n;
                  })}
                />
              </div>
              <p className="pb-2 text-xs text-muted-foreground">
                {annualDiscountPct(s.prices[p], s.annualTotals[p])}% annual
                discount
              </p>
            </div>
          ))}
          <div>
            <Label htmlFor="annual-ids">
              Stripe annual price IDs (comma separated)
            </Label>
            <Input
              id="annual-ids"
              value={s.annualPriceIds.join(", ")}
              onChange={(e) =>
                setS({
                  ...s,
                  annualPriceIds: e.target.value
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
            />
          </div>
          <p className="text-xs text-muted-foreground">
            These are your planning numbers. Changing them does not change what
            customers are charged.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Targets</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="t-f">Founding customers</Label>
            <Input
              id="t-f"
              type="number"
              value={s.targets.founding}
              onChange={num((x, n) => {
                x.targets.founding = n;
              })}
            />
          </div>
          <div>
            <Label htmlFor="t-c">Customers by end of 2027</Label>
            <Input
              id="t-c"
              type="number"
              value={s.targets.customers2027}
              onChange={num((x, n) => {
                x.targets.customers2027 = n;
              })}
            />
          </div>
          <div>
            <Label htmlFor="t-a">ARR by end of 2027 ($)</Label>
            <Input
              id="t-a"
              type="number"
              value={s.targets.arr2027}
              onChange={num((x, n) => {
                x.targets.arr2027 = n;
              })}
            />
          </div>
          {(Object.keys(s.weekly) as (keyof SalesSettings["weekly"])[]).map(
            (k) => (
              <div key={k}>
                <Label htmlFor={`w-${k}`}>Weekly: {WEEKLY_LABEL[k]}</Label>
                <Input
                  id={`w-${k}`}
                  type="number"
                  value={s.weekly[k]}
                  onChange={num((x, n) => {
                    x.weekly[k] = n;
                  })}
                />
              </div>
            ),
          )}
          <Button
            className="sm:col-span-2"
            onClick={() => save.mutate(s)}
            disabled={save.isPending}
          >
            Save assumptions and targets
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Outreach mailing address</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="outreach-address">Street address or PO box</Label>
          <Input
            id="outreach-address"
            maxLength={300}
            placeholder="Street or PO box, city, state, ZIP"
            value={s.outreachAddress}
            onChange={(e) => setS({ ...s, outreachAddress: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            Shown at the bottom of every outreach email, as US email law
            requires.
          </p>
          <Button onClick={() => save.mutate(s)} disabled={save.isPending}>
            Save mailing address
          </Button>
        </CardContent>
      </Card>

      <ImportCard />
      <SuppressionCard />
    </div>
  );
}

const WEEKLY_LABEL = {
  prospectsResearched: "prospects researched",
  outreachApproved: "outreach approved",
  conversations: "conversations",
  demos: "demos",
};

function WeeklyProgress({ s }: { s: SalesSettings }) {
  const { data: prospects = [] } = useProspects();
  const { data: drafts = [] } = useDrafts();
  const { data: history = [] } = useStageHistory();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const actual = {
    prospectsResearched: prospects.filter(
      (p) => p.created_at >= weekAgo && p.source_url,
    ).length,
    outreachApproved: drafts.filter(
      (d) => d.approved_at && d.approved_at >= weekAgo,
    ).length,
    conversations: new Set(
      history
        .filter(
          (h) =>
            h.changed_at >= weekAgo &&
            h.from_stage !== null &&
            ["engaged", "qualified"].includes(h.to_stage),
        )
        .map((h) => h.prospect_id),
    ).size,
    demos: new Set(
      history
        .filter(
          (h) =>
            h.changed_at >= weekAgo &&
            h.from_stage !== null &&
            h.to_stage === "demo",
        )
        .map((h) => h.prospect_id),
    ).size,
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">This week vs targets</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        {(Object.keys(actual) as (keyof typeof actual)[]).map((k) => (
          <div key={k} className="flex justify-between">
            <span>{WEEKLY_LABEL[k]}</span>
            <span className={actual[k] >= s.weekly[k] ? "text-success" : ""}>
              {actual[k]} / {s.weekly[k]}
            </span>
          </div>
        ))}
        <p className="pt-2 text-xs text-muted-foreground">
          Last 7 days. Prospects count only when they have a source link.
        </p>
      </CardContent>
    </Card>
  );
}

function ImportCard() {
  const supabase = useSalesClient();
  const [text, setText] = useState("");
  let rows: Record<string, string>[] = [];
  let parseError = "";
  try {
    rows = parseCsv(text).filter((r) => r["name"]);
  } catch (e) {
    parseError = e instanceof Error ? e.message : "Invalid CSV";
  }
  const save = useSalesWrite(async () => {
    const { data: u } = await supabase.auth.getUser();
    return supabase.from("sales_prospects").insert(
      rows.map((r) => ({
        name: r["name"] ?? "",
        state: r["state"]?.toUpperCase() || null,
        city: r["city"] || null,
        site_count: r["sites"] ? Number(r["sites"]) : null,
        website: r["website"] || null,
        source_url: r["source_url"] || null,
        source_date: r["source_date"] || null,
        research_notes: r["notes"] || null,
        stage: "researched",
        created_by: u.user?.id ?? null,
      })),
    );
  }, "Imported");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Import your research</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Paste CSV with a header row: name, state, city, sites, website,
          source_url, source_date (YYYY-MM-DD), notes. Find centers in the{" "}
          <a
            className="text-primary underline"
            href={HRSA_DIRECTORY_URL}
            target="_blank"
            rel="noreferrer"
          >
            HRSA directory <ExternalLink className="inline h-3 w-3" />
          </a>{" "}
          or{" "}
          <a
            className="text-primary underline"
            href={HRSA_DATA_URL}
            target="_blank"
            rel="noreferrer"
          >
            HRSA data download <ExternalLink className="inline h-3 w-3" />
          </a>
          .
        </p>
        <textarea
          aria-label="CSV to import"
          className={`${fieldClass} h-28 py-2 font-mono text-xs`}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {parseError && (
          <p role="alert" className="text-sm text-destructive">
            {parseError}
          </p>
        )}
        <Button
          disabled={!rows.length || save.isPending}
          onClick={() =>
            save.mutate(undefined, { onSuccess: () => setText("") })
          }
        >
          Import {rows.length || ""} prospect{rows.length === 1 ? "" : "s"}
        </Button>
      </CardContent>
    </Card>
  );
}

function SuppressionCard() {
  const supabase = useSalesClient();
  const { data = [] } = useSuppressions();
  const [v, setV] = useState("");
  const add = useSalesWrite(async () => {
    const x = v.trim().toLowerCase();
    return supabase
      .from("sales_suppressions")
      .insert(
        x.includes("@")
          ? { email: x, reason: "Do not contact" }
          : { domain: x.replace(/^@/, ""), reason: "Do not contact" },
      );
  }, "Added to do-not-contact list");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Do-not-contact list</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Outreach to these addresses or domains cannot be approved. People who
          unsubscribed from MeasureWise emails are also blocked.
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (v.trim()) add.mutate(undefined, { onSuccess: () => setV("") });
          }}
        >
          <Input
            aria-label="Email or domain"
            placeholder="email@example.org or example.org"
            value={v}
            onChange={(e) => setV(e.target.value)}
          />
          <Button type="submit" variant="outline">
            Add
          </Button>
        </form>
        {data.map((d) => (
          <div key={d.id} className="text-sm">
            {d.email ?? `@${d.domain}`}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
