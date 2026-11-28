import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getApprovedOutreach } from "@/lib/sales/sales.functions";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  canExport,
  statusAfterEdit,
  toCsv,
  todayIso,
} from "@/lib/sales/salesModel";
import {
  useSalesClient,
  downloadCsv,
  fieldClass,
  useContacts,
  useDrafts,
  useProspects,
  useSalesWrite,
  type Draft,
} from "./data";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  sent: "Recorded as sent",
};

export function Outreach() {
  const { data: drafts = [], isLoading } = useDrafts();
  const { data: prospects = [] } = useProspects();
  const { data: contacts = [] } = useContacts();
  const [status, setStatus] = useState("all");
  const list = drafts.filter((d) => status === "all" || d.status === status);
  const name = (d: Draft) =>
    prospects.find((p) => p.id === d.prospect_id)?.name ?? "Unknown";
  const contact = (d: Draft) => contacts.find((c) => c.id === d.contact_id);

  const approvedFn = useServerFn(getApprovedOutreach);
  const exportApproved = async () => {
    try {
      const ok = await approvedFn({
        data: {
          ids: drafts.filter((d) => d.status === "approved").map((d) => d.id),
        },
      });
      downloadCsv(
        `approved-outreach-${todayIso()}.csv`,
        toCsv(
          ok.map((d) => ({
            organization: name(d),
            contact: contact(d)?.full_name ?? "",
            email: contact(d)?.email ?? "",
            channel: d.channel,
            subject: d.subject ?? "",
            body: d.body,
            approved_at: d.approved_at,
          })),
        ),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export blocked");
    }
  };

  return (
    <div className="space-y-4">
      <p className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
        Nothing here is ever sent automatically. Approve a draft, copy or export
        it, send it yourself, then record it as sent. Trial and lead follow-up
        emails keep running separately.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          aria-label="Status filter"
          className={`${fieldClass} sm:w-48`}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          onClick={exportApproved}
          disabled={!drafts.some((d) => d.status === "approved")}
        >
          <Download className="mr-2 h-4 w-4" />
          Export approved
        </Button>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !list.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No outreach drafts yet. Open a prospect in Pipeline and choose "New
            outreach draft".
          </CardContent>
        </Card>
      ) : (
        list.map((d) => (
          <DraftCard
            key={d.id}
            d={d}
            org={name(d)}
            contactLabel={
              contact(d)
                ? `${contact(d)?.full_name}${contact(d)?.email ? ` <${contact(d)?.email}>` : ""}`
                : "No contact"
            }
          />
        ))
      )}
    </div>
  );
}

function DraftCard({
  d,
  org,
  contactLabel,
}: {
  d: Draft;
  org: string;
  contactLabel: string;
}) {
  const supabase = useSalesClient();
  const [subject, setSubject] = useState(d.subject ?? "");
  const [body, setBody] = useState(d.body);
  const [reason, setReason] = useState("");
  const dirty = subject !== (d.subject ?? "") || body !== d.body;
  const willReset =
    d.status !== "sent" &&
    dirty &&
    statusAfterEdit(d, { subject: subject || null, body }) !== d.status;
  const save = useSalesWrite(
    async () =>
      supabase
        .from("sales_outreach_drafts")
        .update({ subject: subject || null, body })
        .eq("id", d.id)
        .eq("updated_at", d.updated_at),
    "Saved",
  );
  const setStatus = useSalesWrite(
    async (s: { status: string; rejected_reason?: string | null }) =>
      supabase
        .from("sales_outreach_drafts")
        .update(s)
        .eq("id", d.id)
        .eq("updated_at", d.updated_at),
    "Updated",
  );
  const approvedFn = useServerFn(getApprovedOutreach);
  useEffect(() => {
    setSubject(d.subject ?? "");
    setBody(d.body);
  }, [d.updated_at, d.subject, d.body]);
  const copy = async () => {
    try {
      const [stored] = await approvedFn({ data: { ids: [d.id] } });
      if (!stored) throw new Error("Approved draft unavailable");
      await navigator.clipboard.writeText(
        stored.subject
          ? `Subject: ${stored.subject}\n\n${stored.body}`
          : stored.body,
      );
      toast.success("Copied");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Copy unavailable");
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {org}
          <Badge
            variant={
              d.status === "approved"
                ? "default"
                : d.status === "rejected"
                  ? "destructive"
                  : "secondary"
            }
          >
            {STATUS_LABEL[d.status]}
          </Badge>
          <span className="text-xs font-normal text-muted-foreground">
            {d.channel} · {contactLabel}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input
          aria-label="Subject"
          placeholder="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={d.status === "sent"}
        />
        <textarea
          aria-label="Message"
          className={`${fieldClass} h-36 py-2`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={d.status === "sent"}
        />
        {willReset && (
          <p className="text-xs text-warning">
            Saving this edit sends the message back to Draft. It will need
            approval again.
          </p>
        )}
        {d.rejected_reason && d.status === "rejected" && (
          <p className="text-xs text-muted-foreground">
            Rejected: {d.rejected_reason}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {d.status !== "sent" && (
            <Button
              size="sm"
              variant="outline"
              disabled={!dirty || save.isPending}
              onClick={() => save.mutate(undefined)}
            >
              Save edit
            </Button>
          )}
          {d.status === "draft" && (
            <Button
              size="sm"
              variant="outline"
              disabled={dirty || setStatus.isPending || save.isPending}
              onClick={() => setStatus.mutate({ status: "in_review" })}
            >
              Send to review
            </Button>
          )}
          {(d.status === "draft" || d.status === "in_review") && (
            <Button
              size="sm"
              disabled={dirty || setStatus.isPending || save.isPending}
              onClick={() => setStatus.mutate({ status: "approved" })}
            >
              Approve
            </Button>
          )}
          {(d.status === "draft" ||
            d.status === "in_review" ||
            d.status === "approved") && (
            <span className="flex gap-1">
              <Input
                aria-label="Reject reason"
                className="h-8 w-40"
                placeholder="Reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={dirty || setStatus.isPending || save.isPending}
                onClick={() =>
                  setStatus.mutate({
                    status: "rejected",
                    rejected_reason: reason || null,
                  })
                }
              >
                Reject
              </Button>
            </span>
          )}
          {d.status === "approved" && canExport(d) && !dirty && (
            <Button size="sm" variant="outline" onClick={copy}>
              <Copy className="mr-1 h-3 w-3" />
              Copy
            </Button>
          )}
          {d.status === "approved" && !dirty && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setStatus.mutate({ status: "sent" })}
            >
              I sent this
            </Button>
          )}
          {d.sent_at && (
            <span className="text-xs text-muted-foreground">
              Sent {new Date(d.sent_at).toLocaleDateString()}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
