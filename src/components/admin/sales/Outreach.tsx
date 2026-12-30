import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getApprovedOutreach,
  sendApprovedOutreach,
} from "@/lib/sales/sales.functions";
import {
  DELIVERY_UNCONFIRMED,
  OUTREACH_DAILY_LIMIT,
  OUTREACH_FROM,
  outreachBody,
} from "@/lib/sales/outreachEmail";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Copy, Download, Send } from "lucide-react";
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
  KEY,
  useDrafts,
  useOutreachStatus,
  useProspects,
  useSalesWrite,
  type Draft,
} from "./data";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  sent: "Sent",
};

// An email that may already have gone out must not be exported and sent again.
const isExportable = (d: Draft) =>
  canExport(d) && d.rejected_reason !== DELIVERY_UNCONFIRMED;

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
          ids: drafts.filter(isExportable).map((d) => d.id),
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
        Emails go out from {OUTREACH_FROM} only when you confirm each one, up to{" "}
        {OUTREACH_DAILY_LIMIT} in 24 hours. You can also approve, copy and send a
        message yourself. Trial and lead follow-up emails keep running
        separately.
      </p>
      <SenderStatus />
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
          disabled={!drafts.some(isExportable)}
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
            to={contact(d)?.email ?? null}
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

function sendBlocker(status: ReturnType<typeof useOutreachStatus>) {
  const s = status.data;
  if (status.isPending) return "Checking your mailbox…";
  if (!s) return "Sending could not be checked. Reload to try again.";
  if (!s.mailbox)
    return `Sending is off until the ${OUTREACH_FROM} mailbox is connected.`;
  if (!s.address)
    return "Sending is off until you add your mailing address in Setup.";
  if (s.sentToday >= OUTREACH_DAILY_LIMIT)
    return `Daily limit reached: ${OUTREACH_DAILY_LIMIT} emails in 24 hours.`;
  return null;
}

function SenderStatus() {
  const status = useOutreachStatus();
  const blocker = sendBlocker(status);
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {blocker ??
        `Ready to send. ${status.data?.sentToday ?? 0} of ${OUTREACH_DAILY_LIMIT} emails used in the last 24 hours.`}
    </p>
  );
}

function DraftCard({
  d,
  org,
  to,
  contactLabel,
}: {
  d: Draft;
  org: string;
  to: string | null;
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
  const status = useOutreachStatus();
  const blocker = sendBlocker(status);
  const address = status.data?.address ?? "";
  const unconfirmed =
    d.status !== "sent" && d.rejected_reason === DELIVERY_UNCONFIRMED;
  const [confirming, setConfirming] = useState(false);
  const qc = useQueryClient();
  const sendFn = useServerFn(sendApprovedOutreach);
  const send = useMutation({
    mutationFn: async () => {
      if (!to) throw new Error("Choose an email recipient first");
      return sendFn({ data: { id: d.id, revision: d.updated_at, to, address } });
    },
    onSuccess: () => toast.success(`Email sent to ${to}`),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      setConfirming(false);
      return qc.invalidateQueries({ queryKey: KEY });
    },
  });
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
        {unconfirmed && (
          <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>{DELIVERY_UNCONFIRMED}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={setStatus.isPending}
                onClick={() =>
                  setStatus.mutate({ status: "sent", rejected_reason: null })
                }
              >
                It was sent
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={setStatus.isPending}
                onClick={() =>
                  setStatus.mutate({ status: "draft", rejected_reason: null })
                }
              >
                It was not sent
              </Button>
            </div>
          </div>
        )}
        <div className={unconfirmed ? "hidden" : "flex flex-wrap gap-2"}>
          {d.channel === "email" &&
            ["draft", "in_review", "approved"].includes(d.status) && (
              <Button
                size="sm"
                disabled={
                  !!blocker ||
                  !to ||
                  !d.subject?.trim() ||
                  dirty ||
                  send.isPending ||
                  setStatus.isPending ||
                  save.isPending
                }
                onClick={() => setConfirming(true)}
              >
                <Send className="mr-1 h-3 w-3" />
                Approve and send
              </Button>
            )}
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
              variant="outline"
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
        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
            <AlertDialogHeader>
              <AlertDialogTitle>Send this email now?</AlertDialogTitle>
              <AlertDialogDescription>
                It goes out right away and cannot be recalled.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="min-w-0 space-y-1 break-words text-sm">
              <p>From: {OUTREACH_FROM}</p>
              <p>To: {to}</p>
              <p>Subject: {d.subject}</p>
              <p className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border p-3">
                {outreachBody(d.body, address)}
              </p>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={send.isPending}>
                Cancel
              </AlertDialogCancel>
              <Button disabled={send.isPending} onClick={() => send.mutate()}>
                {send.isPending ? "Sending…" : "Send now"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
